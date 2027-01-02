"""Read-only Implied Volatility Chart (EOD & 5-min Intraday) service for IWSM Strategy Lab.

Serves multi-year EOD OHLC + ATM IV + HV30 + HV10 + 5D MA IV-RV Spread + 252D IV Percentile
and 5-minute Intraday Futures OHLC + ATM IV strictly from verified NSE/BSE archives.
"""
from __future__ import annotations

import asyncio
import json
import math
import re
import time
from collections import OrderedDict, defaultdict
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from fastapi import HTTPException

SYMBOL_RE = re.compile(r'^[A-Z0-9&._-]{1,40}$')
RATE = 0.065

_STATIC_EOD_CACHE: dict[str, Any] = {'mtime': 0.0, 'payload': None}
_COMPUTED_CACHE: OrderedDict[tuple[str, str], tuple[float, dict[str, Any]]] = OrderedDict()
_MAX_CACHE = 48
_CACHE_TTL_SEC = 1800.0


def _norm_cdf(x: float) -> float:
    return 0.5 * (1.0 + math.erf(x / math.sqrt(2.0)))


def _bs_price(opt_type: str, s: float, k: float, t: float, sigma: float, r: float = RATE, q: float = 0.0) -> float:
    if t <= 0 or sigma <= 0:
        return max(0.0, s - k) if opt_type == 'CE' else max(0.0, k - s)
    sq = math.sqrt(t)
    d1 = (math.log(s / k) + (r - q + 0.5 * sigma * sigma) * t) / (sigma * sq)
    d2 = d1 - sigma * sq
    df_r = math.exp(-r * t)
    df_q = math.exp(-q * t)
    if opt_type == 'CE':
        return s * df_q * _norm_cdf(d1) - k * df_r * _norm_cdf(d2)
    return k * df_r * _norm_cdf(-d2) - s * df_q * _norm_cdf(-d1)


def _solve_iv(opt_type: str, s: float, k: float, days: float, price: float, use_fut: bool = False) -> float | None:
    if s <= 0 or k <= 0 or days <= 0 or price <= 0:
        return None
    t = days / 365.0
    q = RATE if use_fut else 0.0
    df_r = math.exp(-RATE * t)
    df_q = math.exp(-q * t)
    intrinsic = max(0.0, s * df_q - k * df_r) if opt_type == 'CE' else max(0.0, k * df_r - s * df_q)
    if price <= intrinsic + 1e-6:
        return None
    lo, hi = 0.01, 2.5
    if price < _bs_price(opt_type, s, k, t, lo, RATE, q) or price > _bs_price(opt_type, s, k, t, hi, RATE, q):
        return None
    for _ in range(32):
        mid = 0.5 * (lo + hi)
        pm = _bs_price(opt_type, s, k, t, mid, RATE, q)
        if abs(pm - price) < 1e-4:
            return mid * 100.0
        if pm > price:
            hi = mid
        else:
            lo = mid
    val = 0.5 * (lo + hi) * 100.0
    return val if 3.0 <= val <= 200.0 else None


def _compute_eod_indicators(raw_rows: list[tuple[str, float, float, float, float, float | None]]) -> list[list[Any]]:
    raw_rows.sort(key=lambda r: r[0])
    log_rets: list[float | None] = [None]
    for i in range(1, len(raw_rows)):
        p, c = raw_rows[i - 1][4], raw_rows[i][4]
        if p > 0 and c > 0:
            lr = math.log(c / p)
            # Guard unadjusted corporate splits/bonuses (e.g. >35% single-day price drop/jump) from blowing up HV30/HV10!
            log_rets.append(lr if abs(lr) <= 0.35 else None)
        else:
            log_rets.append(None)

    def rolling_hv(idx: int, win: int) -> float | None:
        if idx < win:
            return None
        vals = [x for x in log_rets[idx - win + 1 : idx + 1] if x is not None]
        if len(vals) < max(5, int(win * 0.8)):
            return None
        mean = sum(vals) / len(vals)
        var = sum((x - mean) ** 2 for x in vals) / max(1, len(vals) - 1)
        return round(math.sqrt(var) * math.sqrt(252.0) * 100.0, 2)

    hv30s, hv10s, raw_spreads = [], [], []
    iv_series = [r[5] for r in raw_rows]
    for i, (_, _, _, _, _, iv) in enumerate(raw_rows):
        h30 = rolling_hv(i, 30)
        h10 = rolling_hv(i, 10)
        hv30s.append(h30)
        hv10s.append(h10)
        raw_spreads.append(((iv - h30) / h30) * 100.0 if (iv is not None and h30 is not None and h30 > 0.1) else None)

    out = []
    for i, (dt, o, h, l, c, iv) in enumerate(raw_rows):
        sp_win = [x for x in raw_spreads[max(0, i - 4) : i + 1] if x is not None]
        spread = round(sum(sp_win) / len(sp_win), 2) if sp_win else None
        ivp = None
        if iv is not None:
            hist = [x for x in iv_series[max(0, i - 251) : i + 1] if x is not None]
            if len(hist) >= 15:
                ivp = round((sum(1 for x in hist if x < iv) / len(hist)) * 100.0, 2)
        out.append([dt, round(o, 2), round(h, 2), round(l, 2), round(c, 2), iv, hv30s[i], hv10s[i], spread, ivp])
    return out


def _load_static_eod(root_dir: Path) -> dict[str, Any] | None:
    p = root_dir / 'assets' / 'market-cache' / 'iv-eod-history.json'
    if not p.is_file():
        return None
    mtime = p.stat().st_mtime
    if _STATIC_EOD_CACHE['mtime'] == mtime and _STATIC_EOD_CACHE['payload']:
        return _STATIC_EOD_CACHE['payload']
    try:
        data = json.loads(p.read_text(encoding='utf-8'))
        _STATIC_EOD_CACHE['mtime'] = mtime
        _STATIC_EOD_CACHE['payload'] = data
        return data
    except Exception:
        return None


def _aggregate_dataset_to_5m(dataset: dict[str, Any], symbol: str) -> list[list[Any]]:
    contracts = dataset.get('contracts') or []
    underlying = dataset.get('underlying') or []
    if not contracts:
        return []
    by_ts: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for c in contracts:
        if str(c.get('symbol', '')).upper() != symbol:
            continue
        ts = str(c.get('timestamp') or '')
        if len(ts) >= 16 and 'T' in ts:
            by_ts[ts[:16]].append(c)
    if len(by_ts) < 2:
        return []
    spot_map = {str(u.get('timestamp', ''))[:16]: float(u['close']) for u in underlying if u.get('timestamp') and u.get('close')}
    sorted_ts = sorted(by_ts.keys())
    if not any(sorted_ts[i][:10] == sorted_ts[i - 1][:10] for i in range(1, len(sorted_ts))):
        return []

    buckets: dict[str, dict[str, Any]] = {}
    for ts in sorted_ts:
        day = ts[:10]
        hh, mm = int(ts[11:13]), int(ts[14:16])
        bkey = f'{day} {hh:02d}:{(mm // 5) * 5:02d}'
        rows = by_ts[ts]
        futs = sorted((r for r in rows if r.get('type') == 'FUT' and (r.get('close') or 0) > 0), key=lambda r: str(r.get('expiry', '')))
        px = float(futs[0]['close']) if futs else spot_map.get(ts)
        if not px or px <= 0:
            continue
        b = buckets.get(bkey)
        if not b:
            buckets[bkey] = {'ts': bkey, 'day': day, 'o': px, 'h': px, 'l': px, 'c': px, 'rows': rows, 'raw_ts': ts}
        else:
            b['h'] = max(b['h'], px)
            b['l'] = min(b['l'], px)
            b['c'] = px
            b['rows'] = rows
            b['raw_ts'] = ts

    out = []
    for b in buckets.values():
        opts = [r for r in b['rows'] if r.get('type') in ('CE', 'PE') and (r.get('close') or 0) > 0 and str(r.get('expiry', '')) >= b['day']]
        iv_val = None
        if opts:
            exps = sorted({str(r['expiry']) for r in opts})
            chosen = next((e for e in exps if e > b['day']), exps[0])
            exp_opts = [r for r in opts if str(r['expiry']) == chosen]
            strikes = sorted({float(r['strike']) for r in exp_opts if r.get('strike')})
            if strikes:
                atm = min(strikes, key=lambda k: abs(k - b['c']))
                exp_dt = datetime.strptime(chosen, '%Y-%m-%d') + timedelta(hours=15, minutes=30)
                cur_dt = datetime.strptime(b['raw_ts'], '%Y-%m-%dT%H:%M')
                days = max(0.05, (exp_dt - cur_dt).total_seconds() / 86400.0)
                ivs = []
                for side in ('CE', 'PE'):
                    leg = next((r for r in exp_opts if r.get('type') == side and float(r.get('strike', 0)) == atm), None)
                    if not leg:
                        continue
                    raw_iv = leg.get('iv')
                    if isinstance(raw_iv, (int, float)) and math.isfinite(raw_iv) and 2.0 <= raw_iv <= 200.0:
                        ivs.append(float(raw_iv))
                    else:
                        solved = _solve_iv(side, b['c'], atm, days, float(leg['close']), True)
                        if solved is not None:
                            ivs.append(solved)
                if ivs:
                    iv_val = round(sum(ivs) / len(ivs), 2)
        out.append([b['ts'], round(b['o'], 2), round(b['h'], 2), round(b['l'], 2), round(b['c'], 2), iv_val])
    return out


def _build_parquet_eod_rows(parquet_store, sym: str, exch: str) -> list[tuple[str, float, float, float, float, float | None]]:
    """Build verified EOD OHLC + ATM IV series directly from 1-min Parquet partitions (supports SENSEX, NIFTY, BANKNIFTY)."""
    try:
        import polars as pl
    except Exception:
        return []
    parts = parquet_store._partitions_for(sym)
    if not parts:
        return []
    out_rows: list[tuple[str, float, float, float, float, float | None]] = []
    for p in parts[-48:]:
        pf = p.get('path')
        if not pf:
            continue
        try:
            df = (
                pl.scan_parquet(str(pf))
                .filter(pl.col('spot').is_not_null() & (pl.col('spot') > 0))
                .group_by('date')
                .agg([
                    pl.col('spot').first().alias('o'),
                    pl.col('spot').max().alias('h'),
                    pl.col('spot').min().alias('l'),
                    pl.col('spot').last().alias('c'),
                    pl.col('iv').filter(
                        pl.col('iv').is_not_null()
                        & (pl.col('iv') > 0.01)
                        & ((pl.col('strike') - pl.col('spot')).abs() <= pl.col('spot') * 0.015)
                    ).median().alias('atm_iv'),
                ])
                .sort('date')
                .collect()
            )
            for r in df.iter_rows(named=True):
                dt_s = r['date'].isoformat() if hasattr(r['date'], 'isoformat') else str(r['date'])
                raw_iv = r['atm_iv']
                iv_v = None
                if raw_iv is not None and math.isfinite(float(raw_iv)):
                    fv = float(raw_iv)
                    pct_iv = fv * 100.0 if fv <= 2.5 else fv
                    if 2.0 <= pct_iv <= 200.0:
                        iv_v = round(pct_iv, 2)
                out_rows.append((dt_s, float(r['o']), float(r['h']), float(r['l']), float(r['c']), iv_v))
        except Exception:
            continue
    return out_rows


def _put_cache(cache_key: tuple[str, str], res: dict[str, Any]) -> dict[str, Any]:
    _COMPUTED_CACHE[cache_key] = (time.monotonic(), res)
    _COMPUTED_CACHE.move_to_end(cache_key)
    while len(_COMPUTED_CACHE) > _MAX_CACHE:
        _COMPUTED_CACHE.popitem(last=False)
    return res


def install_iv_chart(app, prefix: str = '/api/aliceblue', nse_archive=None, parquet_store=None):
    root_dir = Path(__file__).resolve().parents[2]

    def _compute_sync(sym: str, m: str) -> dict[str, Any]:
        if m == 'eod':
            static = _load_static_eod(root_dir)
            if static and isinstance(static.get('symbols'), dict) and sym in static['symbols']:
                rows = static['symbols'][sym]
                if rows:
                    return {
                        'symbol': sym,
                        'mode': 'eod',
                        'source': f'Verified NSE/BSE Daily Derivatives Archive ({sym})',
                        'columns': static.get('columns', ['date', 'open', 'high', 'low', 'close', 'iv', 'hv30', 'hv10', 'ivRvSpread', 'ivPercentile']),
                        'rows': rows,
                    }

            # Parquet-backed EOD OHLC + ATM IV (covers BSE SENSEX 2023-2026 & NIFTY/BANKNIFTY!)
            exch_eod = 'bse_fo' if sym == 'SENSEX' else 'nse_fo'
            if parquet_store and parquet_store.supports(sym, exch_eod):
                pq_raw = _build_parquet_eod_rows(parquet_store, sym, exch_eod)
                if pq_raw:
                    return {
                        'symbol': sym,
                        'mode': 'eod',
                        'source': f'Verified 1-Minute Options Archive EOD ({sym}, {len(pq_raw)} sessions)',
                        'columns': ['date', 'open', 'high', 'low', 'close', 'iv', 'hv30', 'hv10', 'ivRvSpread', 'ivPercentile'],
                        'rows': _compute_eod_indicators(pq_raw),
                    }

            # On-demand calculation from local NSE archive for any of the 226+ F&O stocks
            if nse_archive and nse_archive.available():
                entries = [e for e in nse_archive._entries() if sym in e.get('symbols', {})][-260:]
                raw_rows = []
                for entry in entries:
                    dt = entry['date']
                    contracts, spot, _ = nse_archive._read_symbol_day(entry, sym)
                    futs = sorted((c for c in contracts if c['type'] == 'FUT' and c['close'] > 0), key=lambda x: x['expiry'])
                    ref_px = spot or (futs[0]['close'] if futs else None)
                    if not ref_px or ref_px <= 0:
                        continue
                    use_fut = not bool(spot)
                    opts = [c for c in contracts if c['type'] in ('CE', 'PE') and c['expiry'] > dt and c['close'] > 0 and c['strike'] > 0]
                    iv_val = None
                    if opts:
                        exps = sorted({c['expiry'] for c in opts})
                        d_cur = datetime.strptime(dt, '%Y-%m-%d').date()
                        chosen = next((e for e in exps if (datetime.strptime(e, '%Y-%m-%d').date() - d_cur).days >= 3), exps[0])
                        dte = max(1, (datetime.strptime(chosen, '%Y-%m-%d').date() - d_cur).days)
                        exp_opts = [c for c in opts if c['expiry'] == chosen]
                        strikes = sorted({c['strike'] for c in exp_opts})
                        if strikes:
                            atm = min(strikes, key=lambda k: abs(k - ref_px))
                            ivs = []
                            for side in ('CE', 'PE'):
                                leg = next((c for c in exp_opts if c['type'] == side and c['strike'] == atm), None)
                                if leg:
                                    v = _solve_iv(side, ref_px, atm, dte, leg['close'], use_fut)
                                    if v is None and not use_fut:
                                        v = _solve_iv(side, ref_px, atm, dte, leg['close'], True)
                                    if v is not None:
                                        ivs.append(v)
                            if ivs:
                                iv_val = round(sum(ivs) / len(ivs), 2)
                    raw_rows.append((dt, ref_px, ref_px, ref_px, ref_px, iv_val))
                if raw_rows:
                    return {
                        'symbol': sym,
                        'mode': 'eod',
                        'source': f'Local NSE Derivatives Archive ({sym}, {len(raw_rows)} sessions)',
                        'columns': ['date', 'open', 'high', 'low', 'close', 'iv', 'hv30', 'hv10', 'ivRvSpread', 'ivPercentile'],
                        'rows': _compute_eod_indicators(raw_rows),
                    }

            return {'symbol': sym, 'mode': 'eod', 'source': '', 'columns': [], 'rows': []}

        # Intraday 5-min mode: check 1-min Parquet store first (NIFTY, BANKNIFTY, SENSEX), then cached replay JSON
        exch = 'bse_fo' if sym == 'SENSEX' else 'nse_fo'
        if parquet_store and parquet_store.supports(sym, exch):
            try:
                cov = parquet_store.coverage(symbol=sym, exchange=exch)
                sym_cov = (cov.get('symbols') or [None])[0]
                latest = sym_cov.get('latestDate') if isinstance(sym_cov, dict) else None
                if latest:
                    end_d = datetime.strptime(latest, '%Y-%m-%d').date()
                    start_s = (end_d - timedelta(days=9)).isoformat()
                    exp_list = parquet_store.expiries(sym, exch, start_s, latest)
                    if exp_list:
                        rep = parquet_store.load_replay(sym, exch, exp_list[0], start_s, latest)
                        ds = rep.get('dataset') if isinstance(rep, dict) else rep
                        rows_5m = _aggregate_dataset_to_5m(ds, sym)
                        if len(rows_5m) >= 2:
                            return {
                                'symbol': sym,
                                'mode': 'intraday',
                                'source': f'Verified 5-Min Futures & ATM IV from 1-Min Archive ({sym})',
                                'columns': ['timestamp', 'open', 'high', 'low', 'close', 'iv'],
                                'rows': rows_5m,
                            }
            except Exception:
                pass

        for fname in ([f'replay-{sym}.json', 'replay-NIFTY-17NOV26.json'] if sym == 'NIFTY' else [f'replay-{sym}.json']):
            rpath = root_dir / 'assets' / 'market-cache' / fname
            if rpath.is_file():
                try:
                    j = json.loads(rpath.read_text(encoding='utf-8'))
                    rows_5m = _aggregate_dataset_to_5m(j.get('dataset') or j, sym)
                    if len(rows_5m) >= 2:
                        return {
                            'symbol': sym,
                            'mode': 'intraday',
                            'source': f'Verified 5-Min Intraday Futures & ATM IV Cache ({sym})',
                            'columns': ['timestamp', 'open', 'high', 'low', 'close', 'iv'],
                            'rows': rows_5m,
                        }
                except Exception:
                    continue

        return {'symbol': sym, 'mode': 'intraday', 'source': '', 'columns': [], 'rows': []}

    @app.get(prefix + '/iv-chart')
    async def iv_chart_endpoint(symbol: str = '', underlying: str = '', mode: str = 'eod'):
        raw_sym = symbol or underlying or 'NIFTY'
        sym = str(raw_sym).strip().upper()
        if sym == 'TATAMOTORS':
            sym = 'TMPV'
        if not SYMBOL_RE.fullmatch(sym):
            raise HTTPException(400, 'Invalid ticker symbol')
        m = str(mode or 'eod').strip().lower()
        if m not in ('eod', 'intraday'):
            raise HTTPException(400, 'Mode must be eod or intraday')

        cache_key = (sym, m)
        cached = _COMPUTED_CACHE.get(cache_key)
        if cached and (time.monotonic() - cached[0]) < _CACHE_TTL_SEC:
            _COMPUTED_CACHE.move_to_end(cache_key)
            return cached[1]

        res = await asyncio.to_thread(_compute_sync, sym, m)
        return _put_cache(cache_key, res)
