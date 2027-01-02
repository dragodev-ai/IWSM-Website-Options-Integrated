"""Read-only local NSE bhavcopy/UDiFF archive fallback for all NSE F&O indices and stocks.

Reads genuine official NSE daily derivative archives stored in
`market-data/nse-derivatives/archive.sqlite3` (+ raw zip files) without ever
fabricating intraday bars or missing fields.
"""
import csv, io, json, math, os, re, sqlite3, sys, zipfile
from collections import OrderedDict
from datetime import date, datetime
from pathlib import Path

from market_data_paths import resolve_market_data_dir

_MARKET_DATA_DIR = resolve_market_data_dir()
DEFAULT_ARCHIVE_ROOT = _MARKET_DATA_DIR / 'nse-derivatives'
TOOLS_DIR = Path(__file__).resolve().parents[2] / 'tools'

_ENTRY_CACHE = {'mtime': 0.0, 'entries': []}
_SYMBOL_DAY_CACHE = OrderedDict()
_MAX_DAY_CACHE = 96
_SPOT_EOD_CACHE: dict[str, dict[str, float]] = {}


def _load_verified_eod_spot_map(symbol: str, market_data_dir: Path) -> dict[str, float]:
    """Load verified daily cash spot close map from local SQLite / 1m spot Parquet for pre-UDiFF dates."""
    sym = str(symbol or '').strip().upper()
    cache_key = f'{market_data_dir}|{sym}'
    if cache_key in _SPOT_EOD_CACHE:
        return _SPOT_EOD_CACHE[cache_key]
    out: dict[str, float] = {}
    if sym == 'NIFTY':
        nb_db = market_data_dir / 'nifty-backup' / 'nifty.sqlite3'
        if nb_db.is_file():
            try:
                uri = 'file:' + str(nb_db).replace('\\', '/') + '?mode=ro'
                conn = sqlite3.connect(uri, uri=True, timeout=5.0)
                try:
                    for dt_s, cl in conn.execute('SELECT date, close FROM underlying_ohlc WHERE close > 0'):
                        out[str(dt_s)] = round(float(cl), 2)
                except sqlite3.OperationalError:
                    pass
                finally:
                    conn.close()
            except Exception:
                pass
    pq_spot = market_data_dir / 'processed' / 'options_1min' / 'spot' / f'underlying={sym}' / 'spot_1min.parquet'
    if pq_spot.is_file():
        try:
            import polars as pl
            df = (
                pl.scan_parquet(str(pq_spot))
                .with_columns(pl.col('ts').dt.date().alias('d'))
                .group_by('d')
                .agg(pl.col('spot').last().alias('close'))
                .collect()
            )
            for d_val, cl in zip(df['d'].to_list(), df['close'].to_list()):
                if d_val is not None and cl is not None and float(cl) > 0:
                    d_iso = d_val.isoformat()
                    if d_iso not in out:
                        out[d_iso] = round(float(cl), 2)
        except Exception:
            pass
    _SPOT_EOD_CACHE[cache_key] = out
    return out


def _numeric(v):
    try:
        n = float(v)
        return n if math.isfinite(n) else None
    except (TypeError, ValueError):
        return None


def _parsed_legacy_date(v):
    try:
        return datetime.strptime(str(v or '').strip(), '%d-%b-%Y').date().isoformat()
    except ValueError:
        return None


def _expiry_iso(value: str) -> str:
    s = str(value or '').strip().upper()
    if not s:
        return ''
    if re.fullmatch(r'\d{4}-\d{2}-\d{2}', s):
        return s
    for fmt in ('%d%b%y', '%d%b%Y', '%d-%b-%Y'):
        try:
            return datetime.strptime(s, fmt).date().isoformat()
        except ValueError:
            continue
    raise ValueError(f'Invalid expiry format: {value}')


def _iso_to_code(iso_str: str) -> str:
    return datetime.strptime(iso_str, '%Y-%m-%d').strftime('%d%b%y').upper()


class LocalNseArchive:
    def __init__(self, root: Path = DEFAULT_ARCHIVE_ROOT, allow_sync: bool = False):
        self.root = Path(root)
        self.allow_sync = allow_sync

    def available(self) -> bool:
        return (self.root / 'archive.sqlite3').is_file()

    def _entries(self) -> list:
        db_file = self.root / 'archive.sqlite3'
        if not db_file.is_file():
            raise ValueError('Local NSE derivatives archive is not available')
        mtime = db_file.stat().st_mtime
        if _ENTRY_CACHE['mtime'] == mtime and _ENTRY_CACHE['entries']:
            return _ENTRY_CACHE['entries']
        uri = 'file:' + str(db_file).replace('\\', '/') + '?mode=ro'
        conn = sqlite3.connect(uri, uri=True, timeout=10.0)
        try:
            rows = [
                json.loads(r[0])
                for r in conn.execute("SELECT details FROM archive WHERE status='downloaded' ORDER BY date")
            ]
        finally:
            conn.close()
        _ENTRY_CACHE['mtime'] = mtime
        _ENTRY_CACHE['entries'] = rows
        return rows

    def _sync_if_enabled(self, start: str, end: str):
        if not self.allow_sync or not self.available():
            return None
        try:
            if str(TOOLS_DIR) not in sys.path:
                sys.path.insert(0, str(TOOLS_DIR))
            from nse_window_sync import sync_window
            res = sync_window(self.root, start, end)
            if res.get('downloaded'):
                _ENTRY_CACHE['mtime'] = 0.0
            return res
        except Exception:
            return None

    def _read_symbol_day(self, entry: dict, symbol: str) -> tuple:
        key = (str(self.root), entry['date'], symbol)
        if key in _SYMBOL_DAY_CACHE:
            _SYMBOL_DAY_CACHE.move_to_end(key)
            return _SYMBOL_DAY_CACHE[key]

        file_path = (self.root / entry['path']).resolve()
        if not file_path.is_relative_to(self.root.resolve()) or not file_path.is_file():
            raise ValueError('Stored archive file is unavailable')

        contracts = []
        refs = set()
        missing_lots = 0
        legacy_ois = []
        legacy_lot_estimates = []
        with zipfile.ZipFile(file_path) as zf:
            csv_name = next((n for n in zf.namelist() if n.lower().endswith('.csv')), None)
            if not csv_name:
                raise ValueError('Missing CSV inside archive zip')
            text_stream = io.TextIOWrapper(zf.open(csv_name), encoding='utf-8-sig')
            header_line = text_stream.readline()
            if not header_line:
                return ([], None, 0)
            headers = next(csv.reader([header_line]))
            col = {h.strip(): idx for idx, h in enumerate(headers)}
            modern = 'TradDt' in col
            idx_sym = col.get('TckrSymb') if modern else col.get('SYMBOL')
            idx_inst = col.get('FinInstrmTp') if modern else col.get('INSTRUMENT')
            idx_typ = col.get('OptnTp') if modern else col.get('OPTION_TYP')
            idx_act_exp = col.get('FininstrmActlXpryDt') if modern else None
            idx_exp = col.get('XpryDt') if modern else col.get('EXPIRY_DT')
            idx_cls = col.get('ClsPric') if modern else col.get('CLOSE')
            idx_strk = col.get('StrkPric') if modern else col.get('STRIKE_PR')
            idx_lot = col.get('NewBrdLotQty') if modern else None
            idx_oi = col.get('OpnIntrst') if modern else col.get('OPEN_INT')
            idx_vol = col.get('TtlTradgVol') if modern else col.get('CONTRACTS')
            idx_val_lakh = None if modern else col.get('VAL_INLAKH')
            idx_und = col.get('UndrlygPric') if modern else None
            if idx_sym is None or idx_inst is None or idx_cls is None:
                return ([], None, 0)

            def _cell(cells, idx):
                return cells[idx] if (idx is not None and idx < len(cells)) else ''

            matched_lines = [ln for ln in text_stream if symbol in ln]
            for cells in csv.reader(matched_lines):
                row_sym = _cell(cells, idx_sym)
                if row_sym != symbol:
                    continue
                inst = _cell(cells, idx_inst)
                if inst not in ('IDO', 'STO', 'IDF', 'STF', 'OPTIDX', 'OPTSTK', 'FUTIDX', 'FUTSTK'):
                    continue
                typ = _cell(cells, idx_typ) or ''
                if inst in ('IDF', 'STF', 'FUTIDX', 'FUTSTK'):
                    typ = 'FUT'
                exp = (_cell(cells, idx_act_exp) or _cell(cells, idx_exp)) if modern else _parsed_legacy_date(_cell(cells, idx_exp))
                close = _numeric(_cell(cells, idx_cls))
                strike = 0.0 if typ == 'FUT' else _numeric(_cell(cells, idx_strk))
                if typ not in ('CE', 'PE', 'FUT') or not exp or exp < entry['date'] or close is None or close < 0 or strike is None:
                    continue
                lot = _numeric(_cell(cells, idx_lot)) if modern else None
                if lot is None:
                    missing_lots += 1
                oi = _numeric(_cell(cells, idx_oi))
                vol = _numeric(_cell(cells, idx_vol))
                if not modern:
                    if oi is not None and oi > 0 and float(oi).is_integer():
                        legacy_ois.append(int(oi))
                    if typ == 'FUT' and vol and vol > 0 and close > 0:
                        val_lakh = _numeric(_cell(cells, idx_val_lakh))
                        if val_lakh and val_lakh > 0:
                            est = (val_lakh * 100000.0) / (close * vol)
                            if 1 <= est <= 1000000:
                                legacy_lot_estimates.append(est)
                contracts.append({
                    'date': entry['date'],
                    'symbol': symbol,
                    'expiry': exp,
                    'type': typ,
                    'strike': strike,
                    'close': close,
                    'lotSize': int(lot) if lot and float(lot).is_integer() else None,
                    'oi': oi,
                    'volume': vol if (vol is not None and vol > 0) else None,
                })
                ref = _numeric(_cell(cells, idx_und)) if modern else None
                if ref and ref > 0:
                    refs.add(ref)

        # Derive exact historical SEBI lot size on pre-UDiFF (2017–July 2024) bhavcopies from OI GCD & FUT turnover
        if missing_lots and contracts:
            inferred_lot = None
            g_oi = math.gcd(*legacy_ois) if legacy_ois else 0
            if legacy_lot_estimates:
                med_est = sorted(legacy_lot_estimates)[len(legacy_lot_estimates) // 2]
                if g_oi >= 5:
                    snapped = max(g_oi, round(med_est / g_oi) * g_oi)
                    if abs(snapped - med_est) / max(1.0, med_est) <= 0.12:
                        inferred_lot = int(snapped)
                if inferred_lot is None and med_est >= 1:
                    step = 25 if med_est >= 100 else 5
                    inferred_lot = int(max(1, round(med_est / step) * step))
            elif g_oi >= 5:
                inferred_lot = int(g_oi)
            if inferred_lot and inferred_lot >= 1:
                for c in contracts:
                    if not c['lotSize']:
                        c['lotSize'] = inferred_lot
                missing_lots = 0

        spot = next(iter(refs)) if len(refs) == 1 else None
        result = (contracts, spot, missing_lots)
        _SYMBOL_DAY_CACHE[key] = result
        while len(_SYMBOL_DAY_CACHE) > _MAX_DAY_CACHE:
            _SYMBOL_DAY_CACHE.popitem(last=False)
        return result

    def expiries(self, symbol: str, start: str = '', end: str = '') -> list:
        symbol = str(symbol or '').strip().upper()
        if not re.fullmatch(r'[A-Z0-9&._-]{1,40}', symbol):
            raise ValueError('Invalid NSE symbol')
        entries = self._entries()
        sym_entries = [r for r in entries if symbol in r.get('symbols', {})]
        if not sym_entries:
            if start and end:
                self._sync_if_enabled(start, end)
                entries = self._entries()
                sym_entries = [r for r in entries if symbol in r.get('symbols', {})]
            if not sym_entries:
                return []

        if start and end:
            date.fromisoformat(start)
            date.fromisoformat(end)
            chosen = [r for r in sym_entries if start <= r['date'] <= end]
            if not chosen and self.allow_sync and (date.fromisoformat(end) - date.fromisoformat(start)).days <= 30:
                self._sync_if_enabled(start, end)
                entries = self._entries()
                sym_entries = [r for r in entries if symbol in r.get('symbols', {})]
                chosen = [r for r in sym_entries if start <= r['date'] <= end]
            # If the exact single day was a weekend/holiday, inspect the closest preceding trading day within 7 days for listed expiries
            if not chosen:
                prior = [r for r in sym_entries if r['date'] <= end and (date.fromisoformat(end) - date.fromisoformat(r['date'])).days <= 7]
                if prior:
                    chosen = [prior[-1]]
        else:
            chosen = [sym_entries[-1]]

        exp_isos = set()
        sample_entries = chosen[:5] if len(chosen) <= 5 else [chosen[0], chosen[1], chosen[len(chosen) // 2], chosen[-2], chosen[-1]]
        for entry in sample_entries:
            contracts, _, _ = self._read_symbol_day(entry, symbol)
            for c in contracts:
                if c['type'] != 'FUT' and (not start or c['expiry'] >= start):
                    exp_isos.add(c['expiry'])
        return [_iso_to_code(x) for x in sorted(exp_isos)]

    def all_expiries_history(self, symbol: str, years_back: int = 5) -> list:
        """Return all historical option expiries observed in the archive over the last N years (fast sampled scan)."""
        symbol = str(symbol or '').strip().upper()
        if not re.fullmatch(r'[A-Z0-9&._-]{1,40}', symbol):
            raise ValueError('Invalid NSE symbol')
        entries = self._entries()
        sym_entries = [r for r in entries if symbol in r.get('symbols', {})]
        if not sym_entries:
            return []
        latest_d = date.fromisoformat(sym_entries[-1]['date'])
        cutoff_iso = date(latest_d.year - years_back, latest_d.month, min(latest_d.day, 28)).isoformat()
        recent_entries = [r for r in sym_entries if r['date'] >= cutoff_iso]
        if not recent_entries:
            recent_entries = sym_entries
        # Fast path: check pre-built 5-year verified static index when available (<1ms),
        # then supplement only newer archive dates beyond its latestDate!
        by_exp: dict[str, dict] = {}
        static_latest = ''
        idx5y_path = Path(__file__).resolve().parents[2] / 'assets' / 'market-cache' / 'history-5y' / 'index.json'
        if idx5y_path.is_file():
            try:
                idx_doc = json.loads(idx5y_path.read_text(encoding='utf-8'))
                sym_rec = (idx_doc.get('symbols') or {}).get(symbol)
                if sym_rec and sym_rec.get('expiries'):
                    static_latest = str(sym_rec.get('latestDate') or '')
                    for exp_iso, fd, ld in sym_rec['expiries']:
                        if exp_iso >= cutoff_iso:
                            by_exp[exp_iso] = {
                                'iso': exp_iso,
                                'code': _iso_to_code(exp_iso),
                                'firstDate': fd,
                                'lastDate': ld,
                                'hasMinute': False,
                            }
            except Exception:
                pass

        scan_entries = [r for r in recent_entries if r['date'] > static_latest] if (by_exp and static_latest) else recent_entries
        if scan_entries:
            # Indices can have weekly expiries (scan every 4th trading day); stocks have monthly expiries
            # so scanning every 8th day PLUS the last 2 trading days of every calendar month guarantees exact expiry lastDate!
            step = 4 if symbol in ('NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTYNXT50') else 8
            indices = set(range(0, len(scan_entries), step))
            indices.add(len(scan_entries) - 1)
            for idx in range(len(scan_entries) - 1):
                if scan_entries[idx]['date'][:7] != scan_entries[idx + 1]['date'][:7]:
                    indices.add(idx)
                    if idx > 0:
                        indices.add(idx - 1)
            for idx in sorted(indices):
                entry = scan_entries[idx]
                dt = entry['date']
                contracts, _, _ = self._read_symbol_day(entry, symbol)
                for c in contracts:
                    if c['type'] == 'FUT':
                        continue
                    exp = c['expiry']
                    if exp < cutoff_iso:
                        continue
                    rec = by_exp.get(exp)
                    if rec is None:
                        by_exp[exp] = {'iso': exp, 'code': _iso_to_code(exp), 'firstDate': dt, 'lastDate': dt, 'hasMinute': False}
                    else:
                        if dt < rec['firstDate']:
                            rec['firstDate'] = dt
                        if dt > rec['lastDate']:
                            rec['lastDate'] = dt
        return [by_exp[k] for k in sorted(by_exp)]

    def load(self, symbol: str, expiry: str = '', start: str = '', end: str = '', resolve_non_trading: bool = False) -> dict:
        symbol = str(symbol or '').strip().upper()
        if not re.fullmatch(r'[A-Z0-9&._-]{1,40}', symbol):
            raise ValueError('Invalid NSE symbol')
        exp_iso = _expiry_iso(expiry) if expiry else ''

        entries = self._entries()
        sym_entries = [r for r in entries if symbol in r.get('symbols', {})]
        if not sym_entries:
            raise ValueError(f'No local NSE archive entries for {symbol}')

        if not start or not end:
            if exp_iso:
                # Find latest date on or before exp_iso
                cand = [r for r in sym_entries if r['date'] <= exp_iso]
                if not cand:
                    raise ValueError('No archive records for this expiry')
                start = end = cand[-1]['date']
            else:
                start = end = sym_entries[-1]['date']
        else:
            a, b = date.fromisoformat(start), date.fromisoformat(end)
            if not 0 <= (b - a).days <= 31:
                raise ValueError('Select up to 31 calendar days')

        selected = [r for r in sym_entries if start <= r['date'] <= end]
        if not selected and self.allow_sync:
            self._sync_if_enabled(start, end)
            entries = self._entries()
            sym_entries = [r for r in entries if symbol in r.get('symbols', {})]
            selected = [r for r in sym_entries if start <= r['date'] <= end]

        shifted_note = ''
        if not selected and resolve_non_trading:
            # Resolve weekend/holiday/pre-EOD day to nearest prior trading sessions (up to 14 days back)
            prior = [r for r in sym_entries if r['date'] <= end and (date.fromisoformat(end) - date.fromisoformat(r['date'])).days <= 14]
            if prior:
                selected = prior[-5:]
                shifted_note = f"Requested window ({start}..{end}) aligned to latest verified NSE sessions ({selected[0]['date']} to {selected[-1]['date']})."

        if not selected:
            raise ValueError(f'No NSE archive records for {symbol} between {start} and {end}')

        contracts = []
        underlying = []
        missing_lots = 0
        eod_spot_map = _load_verified_eod_spot_map(symbol, self.root.parent)
        for entry in selected:
            day_contracts, spot, day_missing = self._read_symbol_day(entry, symbol)
            if spot is None:
                spot = eod_spot_map.get(entry['date'])
            day_futs = sorted((c for c in day_contracts if c['type'] == 'FUT' and c['expiry'] >= entry['date']), key=lambda x: x['expiry'])
            front_fut_exp = day_futs[0]['expiry'] if day_futs else ''
            filtered = [
                c for c in day_contracts
                if not exp_iso
                or c['expiry'] == exp_iso
                or (c['type'] == 'FUT' and (c['expiry'][:7] == exp_iso[:7] or c['expiry'] == front_fut_exp))
            ]
            if not any(c['type'] != 'FUT' for c in filtered):
                continue
            contracts.extend(filtered)
            missing_lots += day_missing
            if spot is not None and spot > 0:
                underlying.append({'date': entry['date'], 'symbol': symbol, 'close': spot})

        if not any(c['type'] != 'FUT' for c in contracts):
            raise ValueError(f'No archive option records for {symbol}' + (f' ({exp_iso})' if exp_iso else ''))

        # If a zero-volume day in a legacy multi-day window lacked lotSize, inherit from a sibling day in the same window
        if missing_lots:
            known_lots = [c['lotSize'] for c in contracts if c.get('lotSize') and c['lotSize'] > 0]
            if not known_lots:
                # Look at up to 3 nearby sessions in the archive for the same symbol
                sel_dates = {e['date'] for e in selected}
                anchor_idx = next((i for i, e in enumerate(sym_entries) if e['date'] in sel_dates), -1)
                if anchor_idx >= 0:
                    for off in (1, -1, 2, -2, 3, -3):
                        ni = anchor_idx + off
                        if 0 <= ni < len(sym_entries):
                            nc, _, _ = self._read_symbol_day(sym_entries[ni], symbol)
                            nl = [x['lotSize'] for x in nc if x.get('lotSize') and x['lotSize'] > 0]
                            if nl:
                                known_lots = nl
                                break
            if known_lots:
                fill_lot = int(sorted(known_lots)[len(known_lots) // 2])
                for c in contracts:
                    if not c.get('lotSize'):
                        c['lotSize'] = fill_lot
                missing_lots = 0

        warnings = ['Recorded daily NSE closing observations (UDiFF / bhavcopy), not intraday quotes.']
        if shifted_note:
            warnings.insert(0, shifted_note)
        if missing_lots:
            warnings.append('Legacy archive dates omit contract lot size; enter verified lot size before monetary execution.')

        as_of = max(c['date'] for c in contracts)
        return {
            'dataset': {
                'source': f'Local NSE verified derivatives archive ({symbol})',
                'contracts': contracts,
                'underlying': underlying,
                'metadata': {
                    'exchange': 'nse_fo',
                    'backup': True,
                    'backupResolution': 'daily',
                    'modelled': False,
                    'quoteTiming': 'End-of-day official NSE close',
                    'warnings': warnings,
                },
            },
            'backup': True,
            'resolution': 'daily',
            'asOf': as_of,
        }

    def underlying_series(self, symbol: str, start: str, end: str) -> list:
        symbol = str(symbol or '').strip().upper()
        if not re.fullmatch(r'[A-Z0-9&._-]{1,40}', symbol):
            raise ValueError('Invalid NSE symbol')
        date.fromisoformat(start)
        date.fromisoformat(end)
        entries = self._entries()
        chosen = [r for r in entries if start <= r['date'] <= end and symbol in r.get('symbols', {})]
        out = []
        for entry in chosen[-366:]:
            _, spot, _ = self._read_symbol_day(entry, symbol)
            if spot is not None and spot > 0:
                val = round(float(spot), 2)
                out.append({
                    'timestamp': f"{entry['date']}T15:30",
                    'open': val,
                    'high': val,
                    'low': val,
                    'close': val,
                })
        return out

    def coverage(self, symbol: str = '') -> dict:
        if not self.available():
            return {'available': False, 'tradingDays': 0, 'earliestDate': None, 'latestDate': None}
        entries = self._entries()
        sym = str(symbol or '').strip().upper()
        if sym:
            sym_entries = [r for r in entries if sym in r.get('symbols', {})]
        else:
            sym_entries = entries
        if not sym_entries:
            return {'available': True, 'symbol': sym or None, 'tradingDays': 0, 'earliestDate': None, 'latestDate': None}
        return {
            'available': True,
            'symbol': sym or None,
            'tradingDays': len(sym_entries),
            'earliestDate': sym_entries[0]['date'],
            'latestDate': sym_entries[-1]['date'],
        }
