"""SQLite-backed Opstra Portfolio persistence for IWSM Strategy Lab (local server mode).

Stores paper/real/custom/archived option strategies cleanly in SQLite with strict
schema validation and parameterized queries. Never places broker orders.
"""
from __future__ import annotations

import json
import sqlite3
import threading
import time
import uuid
from contextlib import closing
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Request

VALID_BUCKETS = {
    'real',
    'paper',
    'custom',
    'real_archive',
    'paper_archive',
    'custom_archive',
}

ARCHIVE_FOR = {
    'real': 'real_archive',
    'paper': 'paper_archive',
    'custom': 'custom_archive',
}

RESTORE_FOR = {v: k for k, v in ARCHIVE_FOR.items()}


def _clean_str(val: Any, max_len: int = 120, default: str = '') -> str:
    s = str(val if val is not None else default).strip()
    return s[:max_len]


def _clean_num(val: Any, default: float = 0.0) -> float:
    try:
        n = float(val)
        return n if n == n and abs(n) < 1e12 else default
    except (TypeError, ValueError):
        return default


def _validate_leg(raw: Any) -> dict[str, Any]:
    if not isinstance(raw, dict):
        raise HTTPException(422, 'Invalid strategy leg')
    typ = _clean_str(raw.get('type'), 10).upper()
    if typ not in ('CE', 'PE', 'FUT'):
        raise HTTPException(422, f'Unsupported leg type: {typ}')
    side = 1 if int(_clean_num(raw.get('side'), 1)) >= 0 else -1
    lots = max(1, min(20000, int(round(_clean_num(raw.get('lots'), 1)))))
    lot_size = max(1, min(1000000, int(round(_clean_num(raw.get('lotSize'), 1)))))
    strike = 0.0 if typ == 'FUT' else max(0.0, _clean_num(raw.get('strike'), 0.0))
    entry = max(0.0, _clean_num(raw.get('entry'), 0.0))
    current = max(0.0, _clean_num(raw.get('current'), entry))
    exit_px = max(0.0, _clean_num(raw.get('exit'), 0.0))
    iv_raw = raw.get('iv')
    iv = None if iv_raw in (None, '') else max(0.1, min(500.0, _clean_num(iv_raw, 15.0)))
    return {
        'id': _clean_str(raw.get('id'), 64) or ('leg-' + uuid.uuid4().hex[:10]),
        'expiry': _clean_str(raw.get('expiry'), 20),
        'type': typ,
        'strike': strike,
        'side': side,
        'lots': lots,
        'lotSize': lot_size,
        'entry': entry,
        'current': current,
        'exit': exit_px,
        'iv': iv,
        'enabled': raw.get('enabled', True) is not False,
        'closed': bool(raw.get('closed', False)),
    }


def _validate_trade(raw: Any) -> dict[str, Any]:
    if not isinstance(raw, dict):
        raise HTTPException(422, 'Invalid trade payload')
    bucket = _clean_str(raw.get('portfolio'), 24, 'paper').lower()
    if bucket not in VALID_BUCKETS:
        raise HTTPException(422, f'Unsupported portfolio bucket: {bucket}')
    legs_in = raw.get('legs')
    if not isinstance(legs_in, list) or not legs_in or len(legs_in) > 64:
        raise HTTPException(422, 'Trade must include 1 to 64 legs')
    legs = [_validate_leg(x) for x in legs_in]
    now_ms = int(time.time() * 1000)
    trade_id = _clean_str(raw.get('id'), 64) or ('trd-' + uuid.uuid4().hex[:12])
    name = _clean_str(raw.get('name'), 100) or 'Untitled Strategy'
    symbol = _clean_str(raw.get('symbol'), 32, 'NIFTY').upper()
    exch = _clean_str(raw.get('exchange'), 16, 'nse_fo').lower()
    if exch not in ('nse_fo', 'bse_fo'):
        exch = 'nse_fo'
    all_closed = all(leg['closed'] for leg in legs)
    status = 'closed' if all_closed or _clean_str(raw.get('status'), 16).lower() == 'closed' else 'open'
    return {
        'id': trade_id,
        'name': name,
        'symbol': symbol,
        'exchange': exch,
        'portfolio': bucket,
        'customGroup': _clean_str(raw.get('customGroup'), 64),
        'lotSize': max(1, min(1000000, int(round(_clean_num(raw.get('lotSize'), legs[0]['lotSize']))))),
        'entrySpot': max(0.0, _clean_num(raw.get('entrySpot'), 0.0)),
        'currentSpot': max(0.0, _clean_num(raw.get('currentSpot'), _clean_num(raw.get('entrySpot'), 0.0))),
        'spotChangePct': _clean_num(raw.get('spotChangePct'), 0.0),
        'entryFutures': max(0.0, _clean_num(raw.get('entryFutures'), 0.0)),
        'payoffDate': _clean_str(raw.get('payoffDate'), 20),
        'notes': _clean_str(raw.get('notes'), 8000),
        'status': status,
        'createdAt': _clean_str(raw.get('createdAt'), 32) or time.strftime('%Y-%m-%dT%H:%M', time.localtime()),
        'updatedAt': now_ms,
        'legs': legs,
    }


class PortfolioRepository:
    def __init__(self, db_path: str):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=15)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._lock, closing(self._connect()) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS portfolio_trades (
                    id TEXT PRIMARY KEY,
                    portfolio TEXT NOT NULL,
                    symbol TEXT NOT NULL,
                    name TEXT NOT NULL,
                    status TEXT NOT NULL,
                    updated_at INTEGER NOT NULL,
                    payload_json TEXT NOT NULL
                )
                """
            )
            conn.execute('CREATE INDEX IF NOT EXISTS idx_portfolio_bucket ON portfolio_trades(portfolio, updated_at DESC)')
            conn.commit()

    def list_all(self) -> list[dict[str, Any]]:
        with self._lock, closing(self._connect()) as conn:
            rows = conn.execute(
                'SELECT payload_json FROM portfolio_trades ORDER BY updated_at DESC'
            ).fetchall()
        out = []
        for row in rows:
            try:
                out.append(json.loads(row['payload_json']))
            except Exception:
                continue
        return out

    def upsert(self, trade: dict[str, Any]) -> dict[str, Any]:
        payload = json.dumps(trade, separators=(',', ':'))
        with self._lock, closing(self._connect()) as conn:
            conn.execute(
                """
                INSERT INTO portfolio_trades (id, portfolio, symbol, name, status, updated_at, payload_json)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    portfolio = excluded.portfolio,
                    symbol = excluded.symbol,
                    name = excluded.name,
                    status = excluded.status,
                    updated_at = excluded.updated_at,
                    payload_json = excluded.payload_json
                """,
                (
                    trade['id'],
                    trade['portfolio'],
                    trade['symbol'],
                    trade['name'],
                    trade['status'],
                    trade['updatedAt'],
                    payload,
                ),
            )
            conn.commit()
        return trade

    def bulk(self, action: str, ids: list[str], target: str = '', clone_ids: dict[str, str] | None = None) -> list[dict[str, Any]]:
        clean_ids = [str(i).strip()[:64] for i in (ids or []) if str(i).strip()]
        if not clean_ids:
            return self.list_all()
        now_ms = int(time.time() * 1000)
        with self._lock, closing(self._connect()) as conn:
            placeholders = ','.join('?' for _ in clean_ids)
            rows = conn.execute(
                f'SELECT id, payload_json FROM portfolio_trades WHERE id IN ({placeholders})',
                clean_ids,
            ).fetchall()
            existing = [json.loads(r['payload_json']) for r in rows]

            if action == 'delete':
                conn.execute(f'DELETE FROM portfolio_trades WHERE id IN ({placeholders})', clean_ids)
            elif action == 'move':
                if target not in VALID_BUCKETS:
                    raise HTTPException(422, f'Invalid target portfolio: {target}')
                for tr in existing:
                    tr['portfolio'] = target
                    tr['updatedAt'] = now_ms
                    conn.execute(
                        'UPDATE portfolio_trades SET portfolio=?, updated_at=?, payload_json=? WHERE id=?',
                        (target, now_ms, json.dumps(tr, separators=(',', ':')), tr['id']),
                    )
            elif action == 'archive':
                dest = target if target in VALID_BUCKETS else ''
                for tr in existing:
                    bucket = dest or ARCHIVE_FOR.get(tr['portfolio'], 'paper_archive')
                    tr['portfolio'] = bucket
                    tr['updatedAt'] = now_ms
                    conn.execute(
                        'UPDATE portfolio_trades SET portfolio=?, updated_at=?, payload_json=? WHERE id=?',
                        (bucket, now_ms, json.dumps(tr, separators=(',', ':')), tr['id']),
                    )
            elif action == 'unarchive':
                for tr in existing:
                    bucket = RESTORE_FOR.get(tr['portfolio'], 'paper')
                    tr['portfolio'] = bucket
                    tr['updatedAt'] = now_ms
                    conn.execute(
                        'UPDATE portfolio_trades SET portfolio=?, updated_at=?, payload_json=? WHERE id=?',
                        (bucket, now_ms, json.dumps(tr, separators=(',', ':')), tr['id']),
                    )
            elif action == 'close':
                for tr in existing:
                    for leg in tr.get('legs', []):
                        if not leg.get('closed'):
                            px = leg.get('current', leg.get('entry', 0))
                            leg['exit'] = px
                            leg['closed'] = True
                    tr['status'] = 'closed'
                    tr['updatedAt'] = now_ms
                    conn.execute(
                        'UPDATE portfolio_trades SET status=?, updated_at=?, payload_json=? WHERE id=?',
                        ('closed', now_ms, json.dumps(tr, separators=(',', ':')), tr['id']),
                    )
            elif action == 'duplicate':
                cid_map = clone_ids if isinstance(clone_ids, dict) else {}
                cid_list = clone_ids if isinstance(clone_ids, list) else []
                for idx, tr in enumerate(existing):
                    clone = json.loads(json.dumps(tr))
                    req_cid = _clean_str(cid_map.get(tr['id']), 64) if cid_map else (
                        _clean_str(cid_list[idx], 64) if idx < len(cid_list) else ''
                    )
                    clone['id'] = req_cid or ('trd-' + uuid.uuid4().hex[:12])
                    clone['updatedAt'] = now_ms + idx + 1
                    clone['createdAt'] = time.strftime('%Y-%m-%dT%H:%M', time.localtime())
                    conn.execute(
                        'INSERT OR REPLACE INTO portfolio_trades (id, portfolio, symbol, name, status, updated_at, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?)',
                        (
                            clone['id'],
                            clone['portfolio'],
                            clone['symbol'],
                            clone['name'],
                            clone['status'],
                            clone['updatedAt'],
                            json.dumps(clone, separators=(',', ':')),
                        ),
                    )
            else:
                raise HTTPException(422, f'Unsupported bulk action: {action}')
            conn.commit()
        return self.list_all()


def install_portfolio(app: FastAPI, db_path: str, prefix: str = '/api/aliceblue') -> PortfolioRepository:
    repo = PortfolioRepository(db_path)
    app.state.portfolio_repo = repo

    @app.get(prefix + '/portfolio/trades')
    async def list_portfolio_trades():
        return {'trades': repo.list_all()}

    @app.post(prefix + '/portfolio/save')
    async def save_portfolio_trade(req: Request):
        body = await req.json()
        trade = _validate_trade(body.get('trade') if isinstance(body, dict) and 'trade' in body else body)
        saved = repo.upsert(trade)
        return {'trade': saved, 'trades': repo.list_all()}

    @app.post(prefix + '/portfolio/bulk')
    async def bulk_portfolio_trades(req: Request):
        body = await req.json()
        if not isinstance(body, dict):
            raise HTTPException(422, 'Expected JSON object')
        action = _clean_str(body.get('action'), 24).lower()
        ids = body.get('ids') if isinstance(body.get('ids'), list) else []
        target = _clean_str(body.get('target'), 24).lower()
        clone_ids = body.get('cloneIds') if isinstance(body.get('cloneIds'), (dict, list)) else None
        trades = repo.bulk(action, ids, target, clone_ids=clone_ids)
        return {'trades': trades}

    return repo
