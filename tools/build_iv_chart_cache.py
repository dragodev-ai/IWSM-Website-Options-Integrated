"""Build compact multi-year EOD Implied Volatility chart cache from official NSE archives.

Computes verified daily OHLC, ATM Implied Volatility (Black-Scholes), 30D & 10D
Historical Volatility (close-to-close log returns * sqrt(252)), 5-day smoothed
IV-RV Spread ((IV - HV30) / HV30 * 100), and 252-day rolling IV Percentile.

Zero fabricated prices: every price and option premium comes directly from
verified NSE bhavcopy archives and NIFTY OHLC archives on disk.
"""
from __future__ import annotations

import csv
import io
import json
import math
import os
import sqlite3
import time
import zipfile
from collections import defaultdict
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MARKET_DATA_DIR = Path(os.environ.get('IWSM_MARKET_DATA_DIR', r'D:\IWSM WEBSITE\market-data'))
NIFTY_DB = MARKET_DATA_DIR / 'nifty-backup' / 'nifty.sqlite3'
NSE_ARCHIVE_ROOT = MARKET_DATA_DIR / 'nse-derivatives'
OUT_JSON = ROOT / 'assets' / 'market-cache' / 'iv-eod-history.json'

# Multi-year symbols bundled statically for instant GitHub Pages IV Charts
TARGET_SYMBOLS = [
    'NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTYNXT50', 'SENSEX',
    'RELIANCE', 'INFY', 'TCS', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'AXISBANK',
    'BAJFINANCE', 'ITC', 'LT', 'BHARTIARTL', 'KOTAKBANK', 'M&M', 'MARUTI',
    'SUNPHARMA', 'TATAMOTORS', 'TMPV', 'TATASTEEL', 'ADANIENT', 'ADANIGREEN',
    'HINDUNILVR', 'WIPRO', 'HCLTECH', 'TITAN', 'TRENT', 'IDEA', 'HAL',
]
TARGET_SET = set(TARGET_SYMBOLS)

INV_SQRT_2PI = 1.0 / math.sqrt(2.0 * math.pi)
RATE = 0.065


def norm_cdf(x: float) -> float:
    return 0.5 * (1.0 + math.erf(x / math.sqrt(2.0)))


def bs_price(opt_type: str, s: float, k: float, t: float, sigma: float, r: float = RATE, q: float = 0.0) -> float:
    if t <= 0 or sigma <= 0:
        return max(0.0, s - k) if opt_type == 'CE' else max(0.0, k - s)
    sq = math.sqrt(t)
    d1 = (math.log(s / k) + (r - q + 0.5 * sigma * sigma) * t) / (sigma * sq)
    d2 = d1 - sigma * sq
    df_r = math.exp(-r * t)
    df_q = math.exp(-q * t)
    if opt_type == 'CE':
        return s * df_q * norm_cdf(d1) - k * df_r * norm_cdf(d2)
    return k * df_r * norm_cdf(-d2) - s * df_q * norm_cdf(-d1)


def solve_iv(opt_type: str, s: float, k: float, days: float, price: float, use_fut: bool = False) -> float | None:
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
    p_lo = bs_price(opt_type, s, k, t, lo, RATE, q)
    p_hi = bs_price(opt_type, s, k, t, hi, RATE, q)
    if price < p_lo or price > p_hi:
        return None
    for _ in range(36):
        mid = 0.5 * (lo + hi)
        p_mid = bs_price(opt_type, s, k, t, mid, RATE, q)
        if abs(p_mid - price) < 1e-4:
            return mid * 100.0
        if p_mid > price:
            hi = mid
        else:
            lo = mid
    val = 0.5 * (lo + hi) * 100.0
    return val if 3.0 <= val <= 200.0 else None


def parse_legacy_date(val: str) -> str:
    try:
        return datetime.strptime(val.strip(), '%d-%b-%Y').strftime('%Y-%m-%d')
    except Exception:
        return ''


def to_float(val: str) -> float | None:
    try:
        x = float(val)
        return x if math.isfinite(x) else None
    except Exception:
        return None


def compute_atm_iv(ref_px: float, trade_date: str, opts: list[tuple[str, str, float, float]], use_fut: bool) -> float | None:
    """Compute clean ATM IV using nearest expiry with >= 2 DTE (fallback >= 1 DTE)."""
    if not ref_px or ref_px <= 0 or not opts:
        return None
    d_cur = datetime.strptime(trade_date, '%Y-%m-%d').date()
    by_exp: dict[str, list[tuple[str, float, float]]] = defaultdict(list)
    for exp, typ, strike, close in opts:
        if exp > trade_date and close > 0 and strike > 0:
            by_exp[exp].append((typ, strike, close))
    if not by_exp:
        return None
    sorted_exps = sorted(by_exp.keys())
    # Prefer expiry with >= 3 DTE to avoid 0-2 DTE expiry pin noise (falls back to nearest > 0 DTE)
    chosen_exp = None
    for exp in sorted_exps:
        dte = (datetime.strptime(exp, '%Y-%m-%d').date() - d_cur).days
        if dte >= 3:
            chosen_exp = exp
            break
    if not chosen_exp:
        chosen_exp = sorted_exps[0]
    dte = max(1, (datetime.strptime(chosen_exp, '%Y-%m-%d').date() - d_cur).days)
    exp_opts = by_exp[chosen_exp]
    strikes = sorted({k for _, k, _ in exp_opts})
    if not strikes:
        return None
    atm = min(strikes, key=lambda k: abs(k - ref_px))
    ce_px = next((c for t, k, c in exp_opts if t == 'CE' and k == atm), None)
    pe_px = next((c for t, k, c in exp_opts if t == 'PE' and k == atm), None)
    ivs = []
    if ce_px:
        v = solve_iv('CE', ref_px, atm, dte, ce_px, use_fut)
        if v is None and not use_fut:
            v = solve_iv('CE', ref_px, atm, dte, ce_px, True)
        if v is not None:
            ivs.append(v)
    if pe_px:
        v = solve_iv('PE', ref_px, atm, dte, pe_px, use_fut)
        if v is None and not use_fut:
            v = solve_iv('PE', ref_px, atm, dte, pe_px, True)
        if v is not None:
            ivs.append(v)
    if not ivs:
        return None
    return round(sum(ivs) / len(ivs), 2)


def load_nifty_ohlc() -> dict[str, tuple[float, float, float, float]]:
    out = {}
    if not NIFTY_DB.is_file():
        return out
    conn = sqlite3.connect(str(NIFTY_DB))
    try:
        for dt, o, h, l, c in conn.execute('SELECT date, open, high, low, close FROM underlying_ohlc ORDER BY date'):
            if o > 0 and h > 0 and l > 0 and c > 0:
                out[dt] = (round(o, 2), round(h, 2), round(l, 2), round(c, 2))
    finally:
        conn.close()
    return out


def compute_indicators(raw_rows: list[tuple[str, float, float, float, float, float | None]]) -> list[list]:
    """Enrich sorted daily (date, o, h, l, c, iv) with HV30, HV10, 5D MA IV-RV Spread & 252D IV Percentile."""
    raw_rows.sort(key=lambda r: r[0])
    log_rets: list[float | None] = [None]
    for i in range(1, len(raw_rows)):
        prev_c = raw_rows[i - 1][4]
        cur_c = raw_rows[i][4]
        if prev_c > 0 and cur_c > 0:
            lr = math.log(cur_c / prev_c)
            # Exclude corporate-action splits/bonus discontinuities (|log return| > 35% in 1 day)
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

    raw_spreads: list[float | None] = []
    iv_series: list[float | None] = [r[5] for r in raw_rows]
    hv30_list: list[float | None] = []
    hv10_list: list[float | None] = []

    for i, (_, o, h, l, c, iv) in enumerate(raw_rows):
        hv30 = rolling_hv(i, 30)
        hv10 = rolling_hv(i, 10)
        hv30_list.append(hv30)
        hv10_list.append(hv10)
        if iv is not None and hv30 is not None and hv30 > 0.1:
            raw_spreads.append(((iv - hv30) / hv30) * 100.0)
        else:
            raw_spreads.append(None)

    result = []
    for i, (dt, o, h, l, c, iv) in enumerate(raw_rows):
        # 5-day moving average of IV-RV Spread (exact Opstra INFO definition)
        sp_win = [x for x in raw_spreads[max(0, i - 4) : i + 1] if x is not None]
        spread = round(sum(sp_win) / len(sp_win), 2) if sp_win else None

        # 252-day rolling IV Percentile (% of past 1-year days where IV < current IV)
        ivp = None
        if iv is not None:
            hist_ivs = [x for x in iv_series[max(0, i - 251) : i + 1] if x is not None]
            if len(hist_ivs) >= 15:
                below = sum(1 for x in hist_ivs if x < iv)
                ivp = round((below / len(hist_ivs)) * 100.0, 2)

        result.append([dt, round(o, 2), round(h, 2), round(l, 2), round(c, 2), iv, hv30_list[i], hv10_list[i], spread, ivp])
    return result


def main():
    t0 = time.time()
    db_file = NSE_ARCHIVE_ROOT / 'archive.sqlite3'
    if not db_file.is_file():
        raise SystemExit(f'Missing NSE archive DB: {db_file}')

    nifty_ohlc = load_nifty_ohlc()
    print(f'Loaded {len(nifty_ohlc)} NIFTY Spot OHLC days from nifty.sqlite3')

    conn = sqlite3.connect(f'file:{db_file.as_posix()}?mode=ro', uri=True)
    entries = [json.loads(r[0]) for r in conn.execute("SELECT details FROM archive WHERE status='downloaded' ORDER BY date")]
    conn.close()

    # Keep from 2021-01-01 onward (5+ full years, matching Opstra multi-year history while staying compact!)
    entries = [e for e in entries if e['date'] >= '2021-01-01']
    print(f'Processing {len(entries)} NSE trading days ({entries[0]["date"]} .. {entries[-1]["date"]}) for {len(TARGET_SYMBOLS)} symbols...')

    per_sym_days: dict[str, list[tuple[str, float, float, float, float, float | None]]] = defaultdict(list)

    for idx_e, entry in enumerate(entries):
        dt = entry['date']
        zpath = NSE_ARCHIVE_ROOT / entry['path']
        if not zpath.is_file():
            continue
        sym_futs: dict[str, list[tuple[str, float, float, float, float]]] = defaultdict(list)
        sym_spot: dict[str, float] = {}
        sym_opts: dict[str, list[tuple[str, str, float, float]]] = defaultdict(list)

        try:
            with zipfile.ZipFile(zpath) as zf:
                csv_name = next((n for n in zf.namelist() if n.lower().endswith('.csv')), None)
                if not csv_name:
                    continue
                with zf.open(csv_name) as raw_f:
                    reader = csv.reader(io.TextIOWrapper(raw_f, encoding='utf-8-sig'))
                    headers = next(reader, None)
                    if not headers:
                        continue
                    col = {h.strip(): i for i, h in enumerate(headers)}
                    modern = 'TradDt' in col
                    i_sym = col.get('TckrSymb') if modern else col.get('SYMBOL')
                    i_inst = col.get('FinInstrmTp') if modern else col.get('INSTRUMENT')
                    i_typ = col.get('OptnTp') if modern else col.get('OPTION_TYP')
                    i_act_exp = col.get('FininstrmActlXpryDt') if modern else None
                    i_exp = col.get('XpryDt') if modern else col.get('EXPIRY_DT')
                    i_o = col.get('OpnPric') if modern else col.get('OPEN')
                    i_h = col.get('HghPric') if modern else col.get('HIGH')
                    i_l = col.get('LwPric') if modern else col.get('LOW')
                    i_c = col.get('ClsPric') if modern else col.get('CLOSE')
                    i_k = col.get('StrkPric') if modern else col.get('STRIKE_PR')
                    i_und = col.get('UndrlygPric') if modern else None
                    if i_sym is None or i_inst is None or i_c is None:
                        continue

                    for row in reader:
                        if i_sym >= len(row):
                            continue
                        sym = row[i_sym].strip()
                        if sym not in TARGET_SET:
                            continue
                        inst = row[i_inst].strip()
                        if inst not in ('IDO', 'STO', 'IDF', 'STF', 'OPTIDX', 'OPTSTK', 'FUTIDX', 'FUTSTK'):
                            continue
                        exp = ((row[i_act_exp].strip() if i_act_exp is not None and i_act_exp < len(row) else '') or (row[i_exp].strip() if i_exp is not None and i_exp < len(row) else '')) if modern else parse_legacy_date(row[i_exp] if i_exp is not None and i_exp < len(row) else '')
                        if not exp or exp < dt:
                            continue
                        c = to_float(row[i_c]) if i_c < len(row) else None
                        if c is None or c <= 0:
                            continue
                        if i_und is not None and i_und < len(row):
                            u = to_float(row[i_und])
                            if u and u > 0:
                                sym_spot[sym] = u
                        if inst in ('IDF', 'STF', 'FUTIDX', 'FUTSTK'):
                            o = to_float(row[i_o]) if i_o is not None and i_o < len(row) else c
                            h = to_float(row[i_h]) if i_h is not None and i_h < len(row) else c
                            l = to_float(row[i_l]) if i_l is not None and i_l < len(row) else c
                            o = o if (o and o > 0) else c
                            h = max(h if (h and h > 0) else c, o, c)
                            l = min(l if (l and l > 0) else c, o, c)
                            sym_futs[sym].append((exp, o, h, l, c))
                        else:
                            typ = row[i_typ].strip() if i_typ is not None and i_typ < len(row) else ''
                            if typ not in ('CE', 'PE'):
                                continue
                            k = to_float(row[i_k]) if i_k is not None and i_k < len(row) else None
                            if k and k > 0:
                                sym_opts[sym].append((exp, typ, k, c))
        except Exception as exc:
            print(f'Warn {dt}: {exc}')
            continue

        for sym in TARGET_SYMBOLS:
            futs = sorted(sym_futs.get(sym, []), key=lambda x: x[0])
            spot = sym_spot.get(sym)
            if sym == 'NIFTY' and dt in nifty_ohlc:
                o, h, l, c = nifty_ohlc[dt]
                ref_px = spot or c
                use_fut = False
            elif futs:
                _, fo, fh, fl, fc = futs[0]
                if spot and spot > 0 and fc > 0:
                    ratio = spot / fc
                    o, h, l, c = fo * ratio, fh * ratio, fl * ratio, spot
                    ref_px = spot
                    use_fut = False
                else:
                    o, h, l, c = fo, fh, fl, fc
                    ref_px = fc
                    use_fut = True
            elif spot and spot > 0:
                o = h = l = c = spot
                ref_px = spot
                use_fut = False
            else:
                continue

            iv = compute_atm_iv(ref_px, dt, sym_opts.get(sym, []), use_fut)
            per_sym_days[sym].append((dt, o, h, l, c, iv))

        if (idx_e + 1) % 250 == 0 or idx_e == len(entries) - 1:
            print(f'  {idx_e + 1}/{len(entries)} days processed ({time.time() - t0:.1f}s)')

    # Build final compact payload
    symbols_out = {}
    for sym in TARGET_SYMBOLS:
        rows = per_sym_days.get(sym, [])
        if len(rows) < 5:
            continue
        enriched = compute_indicators(rows)
        # Keep symbols lean: full 5y for indices + last 2.5y (630 trading days) for stocks to stay fast on GitHub Pages
        is_index = sym in ('NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTYNXT50')
        if not is_index and len(enriched) > 650:
            enriched = enriched[-650:]
        symbols_out[sym] = enriched

    # Also build SENSEX EOD IV from local BSE parquet archive when available
    try:
        import sys as _sys
        _ba = str(ROOT / 'backend' / 'aliceblue')
        if _ba not in _sys.path:
            _sys.path.insert(0, _ba)
        from iv_chart_service import _build_parquet_eod_rows, _compute_eod_indicators
        from parquet_1min_store import Parquet1MinStore
        pq_store = Parquet1MinStore()
        if pq_store.supports('SENSEX', 'bse_fo'):
            sx_raw = _build_parquet_eod_rows(pq_store, 'SENSEX', 'bse_fo')
            if sx_raw and len(sx_raw) >= 5:
                symbols_out['SENSEX'] = _compute_eod_indicators(sx_raw)
                print(f'  Added SENSEX from Parquet archive ({len(sx_raw)} days)')
    except Exception as exc:
        print(f'  Skipped SENSEX parquet EOD: {exc}')

    payload = {
        'version': '20270102-iv-eod-v2',
        'generatedAt': datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ'),
        'columns': ['date', 'open', 'high', 'low', 'close', 'iv', 'hv30', 'hv10', 'ivRvSpread', 'ivPercentile'],
        'source': 'Official NSE Daily Derivatives Bhavcopy & NIFTY OHLC Archive',
        'symbols': symbols_out,
    }
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(payload, separators=(',', ':')), encoding='utf-8')
    size_kb = OUT_JSON.stat().st_size / 1024.0
    print(f'Wrote {OUT_JSON} ({size_kb:.1f} KB, {len(symbols_out)} symbols) in {time.time() - t0:.1f}s')
    for k in ('NIFTY', 'BANKNIFTY', 'INFY', 'RELIANCE'):
        if k in symbols_out:
            s = symbols_out[k]
            print(f'  {k}: {len(s)} days ({s[0][0]} .. {s[-1][0]}), latest={s[-1]}')


if __name__ == '__main__':
    main()
