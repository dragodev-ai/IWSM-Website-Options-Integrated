import csv, io, json, math, os, re, sqlite3, sys, zipfile
from datetime import date, datetime
from pathlib import Path

_REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_REPO_ROOT / 'backend' / 'aliceblue'))
from market_data_paths import resolve_market_data_dir

_MARKET_DIR = resolve_market_data_dir(_REPO_ROOT)
ROOT = _MARKET_DIR / 'nse-derivatives'


def records():
    if not (ROOT / 'archive.sqlite3').exists():
        raise ValueError('The local archive download has not started.')
    db = sqlite3.connect('file:' + str(ROOT / 'archive.sqlite3').replace('\\', '/') + '?mode=ro', uri=True, timeout=10)
    try:
        return [json.loads(r[0]) for r in db.execute("SELECT details FROM archive WHERE status='downloaded' ORDER BY date")]
    finally:
        db.close()


def numeric(v):
    try:
        n = float(v)
        return n if n == n and abs(n) != float('inf') else None
    except Exception:
        return None


def parsed(v):
    try:
        return datetime.strptime(v, '%d-%b-%Y').date().isoformat()
    except Exception:
        return None


def main():
    if len(sys.argv) == 1:
        entries = records()
        symbols = sorted({s for r in entries for s in r.get('symbols', {})})
        return {
            'success': True,
            'dates': [r['date'] for r in entries],
            'symbols': symbols,
            'symbolDates': {s: [r['date'] for r in entries if s in r.get('symbols', {})] for s in symbols},
            'downloadedArchives': len(entries),
            'contractRows': sum(r['rows'] for r in entries),
            'source': 'Local verified NSE daily bhavcopy archives',
            'scope': 'All reported stock/index futures and options; no strike or expiry filtering in the retained originals.',
        }
    if len(sys.argv) != 4:
        raise ValueError('Select symbol, start and end dates.')
    symbol, start, end = sys.argv[1:]
    if not re.fullmatch(r'[A-Z0-9&._-]{1,40}', symbol):
        raise ValueError('Select a valid NSE symbol.')
    a, b = date.fromisoformat(start), date.fromisoformat(end)
    if a > b or (b - a).days > 30:
        raise ValueError('Load up to 31 calendar days at a time. All five years remain on disk.')
    from nse_window_sync import sync_window
    sync = sync_window(ROOT, start, end)
    entries = records()
    selected = [r for r in entries if start <= r['date'] <= end and symbol in r.get('symbols', {})]
    contracts = []
    underlying = []
    sources = []
    missing_lots = 0
    for entry in selected:
        file = (ROOT / entry['path']).resolve()
        if not file.is_relative_to(ROOT.resolve()):
            raise ValueError('Invalid stored archive path.')
        refs = set()
        day_contracts = []
        day_ois = []
        day_fut_lots = []
        day_missing_lots = 0
        with zipfile.ZipFile(file) as z:
            name = next(n for n in z.namelist() if n.lower().endswith('.csv'))
            text_stream = io.TextIOWrapper(z.open(name), encoding='utf-8-sig')
            header_line = text_stream.readline()
            if not header_line:
                continue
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

            def _cell(cells, idx):
                return cells[idx] if (idx is not None and idx < len(cells)) else ''

            matched_lines = [ln for ln in text_stream if symbol in ln]
            for cells in csv.reader(matched_lines):
                if _cell(cells, idx_sym) != symbol:
                    continue
                instrument = _cell(cells, idx_inst)
                if instrument not in ('IDO', 'STO', 'IDF', 'STF', 'OPTIDX', 'OPTSTK', 'FUTIDX', 'FUTSTK'):
                    continue
                typ = _cell(cells, idx_typ) or ''
                if instrument in ('IDF', 'STF', 'FUTIDX', 'FUTSTK'):
                    typ = 'FUT'
                expiry = (_cell(cells, idx_act_exp) or _cell(cells, idx_exp)) if modern else parsed(_cell(cells, idx_exp))
                close = numeric(_cell(cells, idx_cls))
                strike = 0 if typ == 'FUT' else numeric(_cell(cells, idx_strk))
                if typ not in ('CE', 'PE', 'FUT') or not expiry or expiry < entry['date'] or close is None or close < 0 or strike is None:
                    continue
                lot = numeric(_cell(cells, idx_lot)) if modern else None
                if lot is None:
                    day_missing_lots += 1
                oi = numeric(_cell(cells, idx_oi))
                volume = numeric(_cell(cells, idx_vol))
                if not modern:
                    if oi is not None and oi > 0 and float(oi).is_integer():
                        day_ois.append(int(oi))
                    if typ == 'FUT' and volume and volume > 0 and close > 0:
                        vl = numeric(_cell(cells, idx_val_lakh))
                        if vl and vl > 0:
                            est = (vl * 100000.0) / (close * volume)
                            if 1 <= est <= 1000000:
                                day_fut_lots.append(est)
                day_contracts.append({
                    'date': entry['date'],
                    'symbol': symbol,
                    'expiry': expiry,
                    'type': typ,
                    'strike': strike,
                    'close': close,
                    'lotSize': int(lot) if lot and lot.is_integer() else None,
                    'oi': oi,
                    'volume': volume if (volume is not None and volume > 0) else None,
                    'volumeUnit': 'source traded quantity' if modern else 'contracts',
                    'originalExpiry': _cell(cells, idx_exp) if modern else expiry,
                })
                ref = numeric(_cell(cells, idx_und)) if modern else None
                if ref and ref > 0:
                    refs.add(ref)
                if len(contracts) + len(day_contracts) > 200000:
                    raise ValueError('This window exceeds 200,000 records. Select fewer days.')
        if day_missing_lots and day_contracts:
            inferred = None
            g_oi = math.gcd(*day_ois) if day_ois else 0
            if day_fut_lots:
                med = sorted(day_fut_lots)[len(day_fut_lots) // 2]
                if g_oi >= 5:
                    snap = max(g_oi, round(med / g_oi) * g_oi)
                    if abs(snap - med) / max(1.0, med) <= 0.12:
                        inferred = int(snap)
                if inferred is None and med >= 1:
                    step = 25 if med >= 100 else 5
                    inferred = int(max(1, round(med / step) * step))
            elif g_oi >= 5:
                inferred = int(g_oi)
            if inferred and inferred >= 1:
                for c in day_contracts:
                    if not c['lotSize']:
                        c['lotSize'] = inferred
                day_missing_lots = 0
        missing_lots += day_missing_lots
        contracts.extend(day_contracts)
        if len(refs) == 1:
            underlying.append({'date': entry['date'], 'symbol': symbol, 'close': refs.pop()})
        sources.append({'date': entry['date'], 'url': entry['url'], 'rawZipSHA256': entry['sha256']})
    if not contracts:
        raise ValueError('No records for this symbol/date window.' + (' Download unavailable: ' + str(sync['failures'][0]['error']) if sync['failures'] else ' No published derivative report contains this symbol.'))
    warnings = [
        'Recorded daily NSE closing observations, not intraday or executable quotes.',
        'Volume units differ across archive formats: legacy CONTRACTS counts contracts; UDiFF TtlTradgVol retains source traded quantity. Do not merge volume into a common unit without conversion.',
    ]
    if missing_lots:
        warnings.append(str(missing_lots) + ' records have no source lot size; verify dated contract units before monetary replay. Current lot sizes are not backfilled.')
    if len(underlying) < len(selected):
        warnings.append('Underlying reference prices are absent or conflicting on some dates. Spot/IV analytics require a separate verified underlying import; recorded contract-price replay remains available.')
    return {
        'success': True,
        'source': 'NSE local verified bhavcopy archives',
        'contracts': contracts,
        'underlying': underlying,
        'warnings': warnings,
        'metadata': {'sync': sync, 'symbol': symbol, 'requestedStart': start, 'requestedEnd': end, 'sources': sources},
    }


try:
    print(json.dumps(main(), separators=(',', ':'), allow_nan=False))
except Exception as e:
    print(json.dumps({'success': False, 'error': str(e)[:300]}))
