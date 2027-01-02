"""Automated daily morning market data refresh for IWSM Strategy Lab.

Zero manual downloads required:
  1. Loads safe credentials from %LOCALAPPDATA%/IWSM/aliceblue.env (never prints or logs secrets).
  2. Syncs official NSE UDiFF daily derivative bhavcopies into market-data/nse-derivatives/archive.sqlite3
     (or a temporary directory in --cloud mode for GitHub Actions).
  3. Rebuilds assets/market-cache/fno-all-archive.json, expiries.json, instruments.json, and js/fno-archive-bundle.js
     across all active NSE F&O stocks (226+ symbols, latest 7 sessions).
  4. Refreshes live 1-minute intraday replay caches (replay-INFY.json, replay-NIFTY.json with front-month Futures,
     replay-RELIANCE.json, replay-TCS.json, etc.) from official www.nseindia.in without overwriting valid caches
     when pre-market frames < 5.
  5. Optionally stages, commits, and pushes ONLY market-cache JSON/bundle files (--push) so the live website
     stays fresh automatically every morning.
"""
from __future__ import annotations

import argparse
import asyncio
import csv
import io
import json
import os
import subprocess
import sys
import tempfile
import time
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND_ALICE = ROOT / "backend" / "aliceblue"
TOOLS_DIR = ROOT / "tools"
MARKET_CACHE = ROOT / "assets" / "market-cache"

for p in (str(BACKEND_ALICE), str(TOOLS_DIR), str(ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

from market_data_paths import resolve_market_data_dir  # noqa: E402
from alice_service import settings as load_env_settings  # noqa: E402
from nse_archive_fallback import LocalNseArchive, _iso_to_code  # noqa: E402
from nse_live_chain import DEFAULT_LOT_SIZES, NseLiveOptionChain  # noqa: E402
from nse_window_sync import sync_window  # noqa: E402

DEFAULT_ARCHIVE_ROOT = resolve_market_data_dir(ROOT) / "nse-derivatives"

IST = timezone(timedelta(hours=5, minutes=30))

INTRADAY_TARGETS = [
    "INFY",
    "TCS",
    "RELIANCE",
    "HDFCBANK",
    "ICICIBANK",
    "SBIN",
    "AXISBANK",
    "BAJFINANCE",
    "LT",
    "IDEA",
    "NIFTY",
    "BANKNIFTY",
    "FINNIFTY",
    "MIDCPNIFTY",
    "NIFTYNXT50",
]

SAFE_COMMIT_PATHS = [
    "assets/market-cache/fno-all-archive.json",
    "assets/market-cache/expiries.json",
    "assets/market-cache/instruments.json",
    "js/fno-archive-bundle.js",
    *(f"assets/market-cache/replay-{sym}.json" for sym in INTRADAY_TARGETS),
]


def safe_folder() -> Path:
    base = Path(os.environ.get("LOCALAPPDATA") or (Path.home() / ".iwsm"))
    folder = base / "IWSM"
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def log_line(msg: str, log_file: Path | None = None) -> None:
    stamp = datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S IST")
    line = f"[{stamp}] {msg}"
    print(line, flush=True)
    if log_file is not None:
        try:
            log_file.parent.mkdir(parents=True, exist_ok=True)
            with log_file.open("a", encoding="utf-8") as fh:
                fh.write(line + "\n")
        except OSError:
            pass


def check_safe_credentials(log_file: Path | None = None) -> dict:
    folder = safe_folder()
    safe_env = folder / "aliceblue.env"
    cfg = load_env_settings([ROOT / ".env", safe_env])
    status = {
        "safeEnvExists": safe_env.is_file(),
        "appCodeConfigured": bool(cfg.get("ALICEBLUE_APP_CODE")),
        "apiSecretConfigured": bool(cfg.get("ALICEBLUE_API_SECRET")),
        "clientIdConfigured": bool(cfg.get("ALICEBLUE_CLIENT_ID") or cfg.get("ALICEBLUE_USER_ID")),
        "customerApiKeyConfigured": bool(cfg.get("ALICEBLUE_API_KEY")),
        "provider": cfg.get("IWSM_MARKET_DATA_PROVIDER") or "hybrid",
    }
    log_line(
        f"Credentials check: safeEnv={status['safeEnvExists']}, "
        f"appCode={status['appCodeConfigured']}, apiSecret={status['apiSecretConfigured']}, "
        f"clientId={status['clientIdConfigured']}, customerApiKey={status['customerApiKeyConfigured']}, "
        f"provider={status['provider']}",
        log_file,
    )
    return status


def sync_recent_bhavcopies(archive_root: Path, days_back: int, log_file: Path | None = None) -> dict:
    now_ist = datetime.now(IST)
    end_iso = now_ist.strftime("%Y-%m-%d")
    start_iso = (now_ist - timedelta(days=days_back)).strftime("%Y-%m-%d")
    log_line(f"Syncing NSE UDiFF bhavcopies ({start_iso} .. {end_iso}) into {archive_root} ...", log_file)
    res = sync_window(archive_root, start_iso, end_iso)
    log_line(
        f"Bhavcopy sync complete: downloaded={res.get('downloaded', 0)}, "
        f"unavailable={res.get('unavailable', 0)}, failures={len(res.get('failures', []))}",
        log_file,
    )
    return res


def rebuild_fno_all_archive(archive_root: Path, log_file: Path | None = None) -> tuple[dict, dict[str, str]]:
    """Rebuild fno-all-archive.json, expiries.json, instruments.json, and js/fno-archive-bundle.js.

    Returns (out_symbols, front_fut_expiry_by_symbol).
    """
    na = LocalNseArchive(archive_root, allow_sync=False)
    entries = na._entries()
    if not entries:
        raise RuntimeError(f"No downloaded NSE bhavcopies available in {archive_root}")

    recent = entries[-25:]
    dates = [e["date"] for e in recent]
    date_to_idx = {d: i for i, d in enumerate(dates)}
    today_iso = datetime.now(IST).strftime("%Y-%m-%d")
    log_line(f"Rebuilding static 226+ stock archive from {len(dates)} sessions ({dates[0]} .. {dates[-1]}) ...", log_file)

    sym_data: dict[str, dict] = {}
    front_fut_exp: dict[str, str] = {}

    for entry in recent:
        d_idx = date_to_idx[entry["date"]]
        zp = archive_root / entry["path"]
        with zipfile.ZipFile(zp) as zf:
            cname = next(n for n in zf.namelist() if n.lower().endswith(".csv"))
            rd = csv.DictReader(io.TextIOWrapper(zf.open(cname), encoding="utf-8-sig"))
            day_by_sym: dict[str, dict] = {}
            for row in rd:
                modern = "TradDt" in row
                sym = (row.get("TckrSymb") if modern else row.get("SYMBOL")) or ""
                if not sym:
                    continue
                inst = row.get("FinInstrmTp") if modern else row.get("INSTRUMENT")
                if inst not in ("IDO", "STO", "IDF", "STF", "OPTIDX", "OPTSTK", "FUTIDX", "FUTSTK"):
                    continue
                typ = (row.get("OptnTp") if modern else row.get("OPTION_TYP")) or ""
                if inst in ("IDF", "STF", "FUTIDX", "FUTSTK"):
                    typ = "FUT"
                if typ not in ("CE", "PE", "FUT"):
                    continue
                exp = (row.get("FininstrmActlXpryDt") or row.get("XpryDt")) if modern else ""
                if not exp or exp < entry["date"]:
                    continue
                try:
                    cls_v = round(float(row.get("ClsPric") if modern else row.get("CLOSE")), 2)
                    strike = 0.0 if typ == "FUT" else float(row.get("StrkPric") if modern else row.get("STRIKE_PR"))
                    oi = int(float(row.get("OpnIntrst") or 0))
                    vol = int(float(row.get("TtlTradgVol") or 0))
                    lot = int(float(row.get("NewBrdLotQty") or 0)) if modern else 0
                    spot = float(row.get("UndrlygPric") or 0) if modern else 0.0
                except (TypeError, ValueError):
                    continue
                if cls_v < 0:
                    continue
                slot = day_by_sym.setdefault(sym, {"lot": lot, "spot": spot, "rows": []})
                if lot > 0 and not slot["lot"]:
                    slot["lot"] = lot
                if spot > 0 and not slot["spot"]:
                    slot["spot"] = round(spot, 2)
                slot["rows"].append((exp, typ, strike, cls_v, oi, vol))

        for sym, info in day_by_sym.items():
            rows = info["rows"]
            exps_avail = sorted({r[0] for r in rows if r[1] != "FUT"})
            if not exps_avail:
                continue
            # Track earliest active FUT expiry >= today_iso (or latest session) for index weekly->monthly FUT mapping
            fut_exps = sorted({r[0] for r in rows if r[1] == "FUT" and r[0] >= dates[-1]})
            if fut_exps:
                if sym not in front_fut_exp or fut_exps[0] < front_fut_exp[sym]:
                    front_fut_exp[sym] = fut_exps[0]

            is_latest_day = d_idx == len(dates) - 1
            is_index_sym = sym in ("NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "NIFTYNXT50")
            keep_exps = set(exps_avail[: (4 if (is_latest_day and is_index_sym) else (3 if is_latest_day else 2))])
            ref_spot = info["spot"]
            if not ref_spot:
                futs = [r[3] for r in rows if r[1] == "FUT" and r[3] > 0]
                ref_spot = futs[0] if futs else 0
            all_st = sorted({r[2] for r in rows if r[1] != "FUT" and r[0] in keep_exps})
            is_recent_day = d_idx >= max(0, len(dates) - 7)
            half_w = 12 if is_recent_day else 8
            if len(all_st) > (half_w * 2 + 1) and ref_spot > 0:
                atm_i = min(range(len(all_st)), key=lambda i: abs(all_st[i] - ref_spot))
                keep_strikes = set(all_st[max(0, atm_i - half_w) : atm_i + half_w + 1])
            else:
                keep_strikes = set(all_st)

            sd = sym_data.setdefault(
                sym,
                {"l": info["lot"] or DEFAULT_LOT_SIZES.get(sym, 1), "e": set(), "all_e": set(), "u": {}, "c": []},
            )
            sd["all_e"].update(exps_avail)
            if info["lot"] > 0:
                sd["l"] = info["lot"]
            if ref_spot > 0:
                sd["u"][d_idx] = ref_spot
            t_map = {"CE": 0, "PE": 1, "FUT": 2}
            for exp, typ, strike, cls_v, oi, vol in rows:
                if typ == "FUT":
                    if exp in keep_exps or (fut_exps and exp == fut_exps[0]):
                        sd["e"].add(exp)
                        sd["c"].append((d_idx, exp, t_map[typ], 0, cls_v, oi, vol))
                elif exp in keep_exps and strike in keep_strikes:
                    sd["e"].add(exp)
                    st_out = int(strike) if float(strike).is_integer() else round(strike, 2)
                    sd["c"].append((d_idx, exp, t_map[typ], st_out, cls_v, oi, vol))

    out_symbols = {}
    out_expiries = {}
    for sym in sorted(sym_data):
        sd = sym_data[sym]
        exps_sorted = sorted(sd["e"])
        exp_to_i = {e: i for i, e in enumerate(exps_sorted)}
        c_compact = [
            [d_idx, exp_to_i[exp], tc, st, cv, oi, vol]
            for d_idx, exp, tc, st, cv, oi, vol in sd["c"]
        ]
        u_compact = [[di, sp] for di, sp in sorted(sd["u"].items())]
        out_symbols[sym] = {"l": sd["l"], "e": exps_sorted, "u": u_compact, "c": c_compact}

        active_exps = sorted(e for e in (sd.get("all_e") or sd["e"]) if e >= dates[-1])
        if active_exps:
            codes = [_iso_to_code(e) for e in active_exps]
            details = []
            for e, code in zip(active_exps, codes):
                dte = max(
                    0,
                    (datetime.strptime(e, "%Y-%m-%d").date() - datetime.strptime(today_iso, "%Y-%m-%d").date()).days,
                )
                details.append(
                    {"expiry": code, "code": code, "iso": e, "cycle": "monthly", "dte": dte, "expired": e < today_iso}
                )
            out_expiries["nse_fo|" + sym] = {
                "expiries": codes,
                "expiryDetails": details,
                "source": "Verified NSE F&O Archive",
            }

    # Include BSE SENSEX expiry entry from replay-SENSEX.json so static Builder/Simulator never miss bse_fo|SENSEX
    sx_replay_path = MARKET_CACHE / "replay-SENSEX.json"
    if sx_replay_path.is_file():
        try:
            sx_doc = json.loads(sx_replay_path.read_text(encoding="utf-8"))
            sx_exps = sorted({
                c["expiry"]
                for c in (sx_doc.get("dataset") or {}).get("contracts", [])
                if c.get("type") != "FUT" and c.get("expiry")
            })
            if sx_exps:
                sx_codes = [_iso_to_code(e) for e in sx_exps]
                out_expiries["bse_fo|SENSEX"] = {
                    "expiries": sx_codes,
                    "expiryDetails": [
                        {
                            "expiry": code,
                            "code": code,
                            "iso": e,
                            "cycle": "weekly",
                            "dte": max(0, (datetime.strptime(e, "%Y-%m-%d").date() - datetime.strptime(today_iso, "%Y-%m-%d").date()).days),
                            "expired": e < today_iso,
                        }
                        for e, code in zip(sx_exps, sx_codes)
                    ],
                    "source": "Verified BSE SENSEX Archive",
                }
        except Exception:
            pass

    MARKET_CACHE.mkdir(parents=True, exist_ok=True)
    bundle_text = json.dumps({"dates": dates, "symbols": out_symbols}, separators=(",", ":"))
    (MARKET_CACHE / "fno-all-archive.json").write_text(bundle_text, encoding="utf-8")
    (MARKET_CACHE / "expiries.json").write_text(json.dumps(out_expiries, separators=(",", ":")), encoding="utf-8")
    (ROOT / "js" / "fno-archive-bundle.js").write_text(
        f"window.IWSMFnoArchiveBundle={bundle_text};\n", encoding="utf-8"
    )

    # Keep instruments.json synchronized with every active NSE F&O symbol & latest lotSize
    inst_path = MARKET_CACHE / "instruments.json"
    if inst_path.is_file():
        inst_doc = json.loads(inst_path.read_text(encoding="utf-8"))
        inst_list = inst_doc.get("instruments") or []
        by_key = {(x.get("exchange"), x.get("symbol")): x for x in inst_list}
        added = 0
        updated = 0
        for sym, info in out_symbols.items():
            lot = info.get("l") or 1
            hit = by_key.get(("nse_fo", sym))
            if hit is None:
                inst_list.append(
                    {
                        "symbol": sym,
                        "exchange": "nse_fo",
                        "kind": "index" if sym in ("NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "NIFTYNXT50") else "stock",
                        "underlying": sym,
                        "instrumentType": "OPTIDX" if sym in ("NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "NIFTYNXT50") else "OPTSTK",
                        "lotSize": lot,
                        "chainAvailable": True,
                    }
                )
                added += 1
            elif lot > 0 and hit.get("lotSize") != lot:
                hit["lotSize"] = lot
                updated += 1
        inst_list.sort(key=lambda x: (str(x.get("exchange", "")), str(x.get("kind", "")), str(x.get("symbol", ""))))
        inst_doc["instruments"] = inst_list
        inst_path.write_text(json.dumps(inst_doc, separators=(",", ":")), encoding="utf-8")
        log_line(f"Updated instruments.json: total={len(inst_list)}, added={added}, lotUpdated={updated}", log_file)

    log_line(
        f"Rebuilt static archive: {len(out_symbols)} F&O symbols, {len(bundle_text):,} bytes, {len(out_expiries)} expiry schedules",
        log_file,
    )
    return out_symbols, front_fut_exp


async def refresh_live_1min_caches(
    out_symbols: dict,
    front_fut_exp: dict[str, str],
    log_file: Path | None = None,
) -> dict:
    nse = NseLiveOptionChain()
    today_iso = datetime.now(IST).strftime("%Y-%m-%d")
    start_iso = (datetime.now(IST) - timedelta(days=5)).strftime("%Y-%m-%d")
    refreshed = []
    kept_existing = []
    errors = []

    try:
        for sym in INTRADAY_TARGETS:
            try:
                exps = await nse.fetch_expiries(sym)
                if not exps:
                    kept_existing.append((sym, "no_live_expiries"))
                    continue
                chosen = exps[0]
                lot = out_symbols.get(sym, {}).get("l") or DEFAULT_LOT_SIZES.get(sym, 1)
                fut_iso = front_fut_exp.get(sym, "")
                ds = await nse.intraday_minute_dataset(
                    sym,
                    chosen,
                    start=start_iso,
                    end=today_iso,
                    lot_size=lot,
                    futures_expiry_iso=fut_iso,
                    futures_lot_size=lot,
                    strike_window=18,
                )
                frames = sorted({c["timestamp"] for c in ds.get("contracts", [])})
                futs = sum(1 for c in ds.get("contracts", []) if c.get("type") == "FUT")
                if len(frames) >= 5:
                    out_p = MARKET_CACHE / f"replay-{sym}.json"
                    out_p.write_text(
                        json.dumps(
                            {
                                "dataset": ds,
                                "notice": f"Verified 1-minute intraday {sym} ({chosen}) option chain ({len(frames)} bars).",
                            },
                            separators=(",", ":"),
                        ),
                        encoding="utf-8",
                    )
                    refreshed.append({"symbol": sym, "expiry": chosen, "frames": len(frames), "futures": futs})
                    log_line(f"  1m cache refreshed: {sym} ({chosen}) frames={len(frames)} futs={futs}", log_file)
                else:
                    kept_existing.append((sym, f"only_{len(frames)}_frames"))
                    log_line(f"  1m cache kept existing: {sym} ({chosen}) returned only {len(frames)} frames", log_file)
            except Exception as exc:
                errors.append((sym, f"{type(exc).__name__}: {str(exc)[:120]}"))
                log_line(f"  1m cache skipped {sym}: {type(exc).__name__}: {str(exc)[:120]}", log_file)
    finally:
        await nse.aclose()

    return {"refreshed": refreshed, "keptExisting": kept_existing, "errors": errors}


def git_commit_and_push_market_cache(log_file: Path | None = None) -> dict:
    """Commit & push ONLY generated market-cache JSON/bundle files — never secrets or source code."""
    existing_paths = [p for p in SAFE_COMMIT_PATHS if (ROOT / p).is_file()]
    diff_chk = subprocess.run(
        ["git", "diff", "--name-only", "--", *existing_paths],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
    )
    changed = [line.strip() for line in (diff_chk.stdout or "").splitlines() if line.strip()]
    if not changed:
        log_line("Git push skipped: market cache files already up to date.", log_file)
        return {"pushed": False, "changed": []}

    stamp = datetime.now(IST).strftime("%Y-%m-%d %H:%M IST")
    subprocess.run(["git", "add", "--", *changed], cwd=str(ROOT), check=True)
    subprocess.run(
        ["git", "commit", "-m", f"Auto-refresh NSE market cache ({stamp})"],
        cwd=str(ROOT),
        check=True,
        capture_output=True,
        text=True,
    )
    branch_out = subprocess.run(
        ["git", "rev-parse", "--abbrev-ref", "HEAD"],
        cwd=str(ROOT),
        check=True,
        capture_output=True,
        text=True,
    )
    branch = branch_out.stdout.strip() or "main"
    subprocess.run(["git", "push", "origin", branch], cwd=str(ROOT), check=True, capture_output=True, text=True)
    if branch != "main":
        subprocess.run(
            ["git", "push", "origin", f"{branch}:main"],
            cwd=str(ROOT),
            check=True,
            capture_output=True,
            text=True,
        )
    log_line(f"Pushed {len(changed)} refreshed market-cache files to origin/{branch} and main.", log_file)
    return {"pushed": True, "changed": changed, "branch": branch}


def main() -> int:
    parser = argparse.ArgumentParser(description="Automated morning market data refresh for IWSM Strategy Lab")
    parser.add_argument("--cloud", action="store_true", help="Use temp bhavcopy dir for stateless GitHub Actions runs")
    parser.add_argument("--skip-1m", action="store_true", help="Skip live 1-minute intraday refresh (bhavcopy + archive only)")
    parser.add_argument("--push", action="store_true", help="Commit & push refreshed market-cache files to GitHub")
    parser.add_argument("--days-back", type=int, default=12, help="Calendar days of NSE UDiFF bhavcopies to sync")
    args = parser.parse_args()

    t0 = time.perf_counter()
    log_dir = safe_folder() / "logs"
    log_file = None if args.cloud else (log_dir / "morning-refresh.log")
    log_line("=== IWSM Automated Morning Market Data Refresh Started ===", log_file)

    cred_status = check_safe_credentials(log_file)
    summary: dict = {
        "startedAtIST": datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S IST"),
        "cloudMode": args.cloud,
        "credentials": cred_status,
    }

    if args.cloud:
        with tempfile.TemporaryDirectory(prefix="iwsm-nse-sync-") as tmp:
            arch_root = Path(tmp)
            summary["bhavcopySync"] = sync_recent_bhavcopies(arch_root, max(12, args.days_back), log_file)
            out_symbols, front_fut = rebuild_fno_all_archive(arch_root, log_file)
    else:
        arch_root = DEFAULT_ARCHIVE_ROOT
        summary["bhavcopySync"] = sync_recent_bhavcopies(arch_root, args.days_back, log_file)
        out_symbols, front_fut = rebuild_fno_all_archive(arch_root, log_file)

    summary["activeFnOSymbols"] = len(out_symbols)

    if not args.skip_1m:
        summary["intraday1m"] = asyncio.run(refresh_live_1min_caches(out_symbols, front_fut, log_file))

    if args.push:
        try:
            summary["gitPush"] = git_commit_and_push_market_cache(log_file)
        except Exception as exc:
            summary["gitPush"] = {"pushed": False, "error": f"{type(exc).__name__}: {exc}"}
            log_line(f"Git push warning: {type(exc).__name__}: {exc}", log_file)

    summary["elapsedSec"] = round(time.perf_counter() - t0, 2)
    summary["finishedAtIST"] = datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S IST")

    if not args.cloud:
        try:
            log_dir.mkdir(parents=True, exist_ok=True)
            (log_dir / "last-refresh-status.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
        except OSError:
            pass

    log_line(
        f"=== Morning Refresh Complete in {summary['elapsedSec']}s "
        f"(symbols={summary['activeFnOSymbols']}, "
        f"1mRefreshed={len(summary.get('intraday1m', {}).get('refreshed', []))}) ===",
        log_file,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
