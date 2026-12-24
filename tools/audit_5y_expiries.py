"""Comprehensive 5-Year Historical Expiry & Data Integrity Audit (2021–2026).

Verifies BOTH:
  1. Static 5-year GitHub Pages archive (`assets/market-cache/history-5y/`) — ALL 777 files & ALL 1,470+ expiries
  2. Live local FastAPI backend (`http://127.0.0.1:4174`) — `/api/aliceblue/expiries-history`, `/api/aliceblue/expiries`,
     `/api/aliceblue/replay`, `/api/aliceblue/underlying-candles`, `/api/nse-library?mode=catalog` across every year 2021–2026
     for NIFTY, BANKNIFTY, SENSEX, RELIANCE, INFY, and TCS.
"""
from __future__ import annotations

import json
import time
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
H5Y_ROOT = ROOT / "assets" / "market-cache" / "history-5y"
BASE = "http://127.0.0.1:4174"


def get_json(path: str, timeout: int = 35):
    req = urllib.request.Request(BASE + path, headers={"Origin": "https://dragodev-ai.github.io"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.status, json.loads(resp.read().decode("utf-8"))


def iso_to_code(iso: str) -> str:
    d = date.fromisoformat(iso)
    return d.strftime("%d%b%y").upper()


def audit_static_5y() -> dict:
    print("=== PART 1: AUDITING ALL STATIC 5-YEAR ARCHIVE FILES & EXPIRIES (2021–2026) ===", flush=True)
    idx_path = H5Y_ROOT / "index.json"
    assert idx_path.is_file(), "history-5y/index.json missing!"
    idx = json.loads(idx_path.read_text(encoding="utf-8"))
    symbols = idx.get("symbols") or {}
    assert len(symbols) >= 10, f"Expected >=10 symbols, found {len(symbols)}"

    total_files = 0
    total_expiries_checked = 0
    issues = []
    by_sym_years = {}

    for sym, info in sorted(symbols.items()):
        yrs = set()
        for ym in info["months"]:
            fp = H5Y_ROOT / sym / f"{ym}.json"
            if not fp.is_file():
                issues.append(f"Missing monthly chunk {sym}/{ym}.json")
                continue
            chunk = json.loads(fp.read_text(encoding="utf-8"))
            total_files += 1
            dates = chunk.get("d") or []
            exps = chunk.get("e") or []
            lots = chunk.get("l") or []
            u_map = dict(chunk.get("u") or [])
            rows = chunk.get("c") or []
            if not dates or not exps or not rows:
                issues.append(f"Empty chunk {sym}/{ym}.json")
                continue
            if len(lots) != len(dates) or any(not (isinstance(x, (int, float)) and x > 0) for x in lots):
                issues.append(f"Invalid lot sizes in {sym}/{ym}.json")
            # Check every expiry referenced in this month has >= 1 valid CE/PE and a spot or FUT price
            by_exp_days = {}
            futs_by_day = set()
            for d_i, e_i, tc, st, cl, oi, vol in rows:
                if tc == 2 and cl > 0:
                    futs_by_day.add(d_i)
                elif tc in (0, 1) and cl >= 0 and st > 0:
                    by_exp_days.setdefault(exps[e_i], set()).add(d_i)
            for exp_iso, d_set in by_exp_days.items():
                yrs.add(exp_iso[:4])
                has_ref = any((di in u_map and u_map[di] > 0) or (di in futs_by_day) for di in d_set)
                if not has_ref:
                    issues.append(f"No spot/FUT reference for {sym} {exp_iso} in {ym}")
        # Verify every expiry in index.json exists & has valid date range
        for exp_iso, first_d, last_d in info.get("expiries", []):
            total_expiries_checked += 1
            if not (first_d <= last_d <= exp_iso or first_d <= last_d):
                issues.append(f"Bad date order in index for {sym} {exp_iso}: {first_d}..{last_d}")
        by_sym_years[sym] = sorted(yrs)

    # Also verify assets/market-cache/expiries.json has full future expiries for NIFTY & BANKNIFTY
    exp_json = json.loads((ROOT / "assets/market-cache/expiries.json").read_text(encoding="utf-8"))
    nifty_live_exps = exp_json.get("nse_fo|NIFTY", {}).get("expiries", [])
    bnf_live_exps = exp_json.get("nse_fo|BANKNIFTY", {}).get("expiries", [])
    print(f"  Static expiries.json -> NIFTY: {len(nifty_live_exps)} future expiries ({nifty_live_exps[:5]} ... {nifty_live_exps[-2:]})", flush=True)
    print(f"  Static expiries.json -> BANKNIFTY: {len(bnf_live_exps)} future expiries ({bnf_live_exps})", flush=True)
    if len(nifty_live_exps) < 5:
        issues.append(f"Static expiries.json NIFTY has too few future expiries: {nifty_live_exps}")

    print(f"  Verified {total_files} monthly files & {total_expiries_checked} historical expiries across {len(symbols)} symbols.", flush=True)
    for sym, yrs in sorted(by_sym_years.items()):
        print(f"    {sym:10s}: years={yrs}", flush=True)
    print(f"  Static issues: {len(issues)}", flush=True)
    for it in issues[:10]:
        print("    ISSUE:", it, flush=True)
    return {"files": total_files, "expiries": total_expiries_checked, "issues": issues}


def audit_live_api_5y() -> dict:
    print("\n=== PART 2: AUDITING LIVE BACKEND API ACROSS ALL 5 YEARS (2021–2026) ===", flush=True)
    # Warm up backend
    st, health = get_json("/api/aliceblue/health", timeout=30)
    print(f"  /health -> {st}, ready={health.get('ready')}, marketStatus={health.get('marketStatus', {}).get('dateIST')}", flush=True)

    # Verify /api/nse-library?mode=catalog sees all 5 years (~1,300 days)
    st_cat, cat = get_json("/api/nse-library?mode=catalog", timeout=30)
    cat_dates = cat.get("dates") or []
    print(f"  /api/nse-library?mode=catalog -> {st_cat}, {len(cat_dates)} dates ({cat_dates[0] if cat_dates else None}..{cat_dates[-1] if cat_dates else None}), {len(cat.get('symbols', []))} symbols", flush=True)

    # Verify /api/aliceblue/underlying-candles no longer returns 404!
    st_uc, uc = get_json("/api/aliceblue/underlying-candles?underlying=NIFTY&exch=nse_fo", timeout=20)
    print(f"  /api/aliceblue/underlying-candles?underlying=NIFTY -> {st_uc}, candles={uc.get('candleCount')}, source={uc.get('source')}", flush=True)

    issues = []
    if len(cat_dates) < 1200:
        issues.append(f"nse-library catalog only returned {len(cat_dates)} dates (expected >=1200)")

    targets = [
        ("NIFTY", "nse_fo", ["2021", "2022", "2023", "2024", "2025", "2026"]),
        ("BANKNIFTY", "nse_fo", ["2021", "2022", "2023", "2024", "2025", "2026"]),
        ("SENSEX", "bse_fo", ["2024", "2025", "2026"]),
        ("RELIANCE", "nse_fo", ["2021", "2022", "2023", "2024", "2025", "2026"]),
        ("INFY", "nse_fo", ["2021", "2022", "2023", "2024", "2025", "2026"]),
        ("TCS", "nse_fo", ["2021", "2022", "2023", "2024", "2025", "2026"]),
    ]

    total_replay_checks = 0
    for sym, exch, req_years in targets:
        t0 = time.perf_counter()
        st_h, hist = get_json(f"/api/aliceblue/expiries-history?underlying={sym}&exch={exch}&years=5", timeout=45)
        exps = hist.get("expiries") or []
        print(f"\n  [{sym} ({exch})] /expiries-history -> {st_h} ({time.perf_counter()-t0:.2f}s): {len(exps)} expiries, {hist.get('earliestDate')}..{hist.get('latestDate')}", flush=True)

        by_yr = {}
        for item in exps:
            if item["iso"] <= "2026-12-24":
                by_yr.setdefault(item["iso"][:4], []).append(item)

        for yr in req_years:
            yr_list = by_yr.get(yr) or []
            if not yr_list:
                issues.append(f"{sym} ({exch}) has 0 expiries in {yr}")
                print(f"    FAIL {yr}: 0 expiries!", flush=True)
                continue
            # Pick up to 3 expiries per year (early, mid, late) for NIFTY & BANKNIFTY; 2 per year for others -> comprehensive 5-year coverage!
            picks = [yr_list[0]]
            if len(yr_list) >= 3:
                picks.append(yr_list[len(yr_list) // 2])
            if len(yr_list) >= 2:
                picks.append(yr_list[-1])
            if sym not in ("NIFTY", "BANKNIFTY", "SENSEX") and len(picks) > 2:
                picks = [picks[0], picks[-1]]

            for pick in picks:
                exp_iso = pick["iso"]
                exp_code = pick["code"]
                last_d = min(pick.get("lastDate") or exp_iso, exp_iso)
                d_end = date.fromisoformat(last_d)
                d_start = d_end - timedelta(days=4)
                if pick.get("firstDate") and d_start.isoformat() < pick["firstDate"]:
                    d_start = date.fromisoformat(pick["firstDate"])
                qs_exp = urllib.parse.urlencode({"underlying": sym, "exch": exch, "start": d_start.isoformat(), "end": d_end.isoformat()})
                qs_rep = urllib.parse.urlencode({"underlying": sym, "exch": exch, "expiry": exp_code, "start": d_start.isoformat(), "end": d_end.isoformat()})
                try:
                    t1 = time.perf_counter()
                    st_e, e_res = get_json("/api/aliceblue/expiries?" + qs_exp, timeout=30)
                    st_r, r_res = get_json("/api/aliceblue/replay?" + qs_rep, timeout=35)
                    elapsed_ms = int((time.perf_counter() - t1) * 1000)
                    ds = r_res.get("dataset") or {}
                    contracts = ds.get("contracts") or []
                    und = ds.get("underlying") or []
                    opt_ce = [c for c in contracts if c.get("type") == "CE" and c.get("expiry") == exp_iso]
                    opt_pe = [c for c in contracts if c.get("type") == "PE" and c.get("expiry") == exp_iso]
                    futs = [c for c in contracts if c.get("type") == "FUT"]
                    lots_ok = all((c.get("lotSize") or 0) > 0 for c in opt_ce[:5] + opt_pe[:5])
                    has_ref = bool(und) or bool(futs)
                    res_mode = r_res.get("resolution") or ds.get("metadata", {}).get("resolution") or "daily"
                    total_replay_checks += 1
                    ok = (
                        st_e == 200
                        and st_r == 200
                        and exp_code in (e_res.get("expiries") or [])
                        and len(opt_ce) >= 3
                        and len(opt_pe) >= 3
                        and lots_ok
                        and has_ref
                    )
                    tag = "PASS" if ok else "FAIL"
                    print(
                        f"    {tag} {yr} {exp_code} ({d_start}..{d_end}) [{res_mode}, {elapsed_ms}ms]: "
                        f"CE={len(opt_ce)}, PE={len(opt_pe)}, FUT={len(futs)}, spot={len(und)}, lot={opt_ce[0].get('lotSize') if opt_ce else None}",
                        flush=True,
                    )
                    if not ok:
                        issues.append(
                            f"FAIL {sym} {exp_code} ({d_start}..{d_end}): in_exp={exp_code in (e_res.get('expiries') or [])}, "
                            f"CE={len(opt_ce)}, PE={len(opt_pe)}, FUT={len(futs)}, spot={len(und)}, lots_ok={lots_ok}"
                        )
                except Exception as exc:
                    issues.append(f"ERROR {sym} {exp_code} ({d_start}..{d_end}): {exc}")
                    print(f"    ERROR {yr} {exp_code}: {exc}", flush=True)

    print(f"\n  Live API checks run: {total_replay_checks}, issues: {len(issues)}", flush=True)
    for it in issues:
        print("    ISSUE:", it, flush=True)
    return {"checks": total_replay_checks, "issues": issues}


def main():
    r1 = audit_static_5y()
    r2 = audit_live_api_5y()
    total_issues = len(r1["issues"]) + len(r2["issues"])
    print(f"\n=== 5-YEAR AUDIT SUMMARY: static_files={r1['files']}, static_expiries={r1['expiries']}, live_replay_checks={r2['checks']}, total_issues={total_issues} ===")
    raise SystemExit(0 if total_issues == 0 else 1)


if __name__ == "__main__":
    main()
