"""Refresh static heatmap cache (`assets/heatmap-cache/*.json` & `js/heatmap-snapshot-bundle.js`)
from the official NSE cash-market & indices feed via backend/heatmap.

Used both for one-off local refreshes and scheduled GitHub Actions snapshots so the
static GitHub Pages site always displays the latest verified exchange session data
when no live 1-second backend is connected.
"""
from __future__ import annotations

import asyncio
import json
import re
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND_ALICE = ROOT / "backend" / "aliceblue"
SP = BACKEND_ALICE / ".venv" / "Lib" / "site-packages"
for p in (str(SP), str(ROOT), str(BACKEND_ALICE)):
    if p not in sys.path and Path(p).exists():
        sys.path.insert(0, p)

from backend.heatmap.heatmap_cache_service import HeatmapCacheService  # noqa: E402
from backend.heatmap.heatmap_service import COLOR_METRICS, SIZE_METRICS, HeatmapService  # noqa: E402
from backend.heatmap.market_data_service import MarketDataService  # noqa: E402
from backend.heatmap.quote_normalization_service import QuoteNormalizationService  # noqa: E402
from backend.heatmap.sector_classification_service import SectorClassificationService  # noqa: E402
from backend.heatmap.stock_universe_service import StockUniverseService  # noqa: E402


async def build_snapshots() -> int:
    out_dir = ROOT / "assets" / "heatmap-cache"
    out_dir.mkdir(parents=True, exist_ok=True)
    bundle_path = ROOT / "js" / "heatmap-snapshot-bundle.js"

    with tempfile.TemporaryDirectory(prefix="iwsm-hm-refresh-") as tmp:
        db_path = str(Path(tmp) / "heatmap.sqlite3")
        cache = HeatmapCacheService(db_path=db_path)
        classifier = SectorClassificationService()
        normalizer = QuoteNormalizationService()
        universes = StockUniverseService(cache=cache, classifier=classifier, http_client=None)
        market_data = MarketDataService(
            cache=cache,
            universe_service=universes,
            normalizer=normalizer,
            classifier=classifier,
        )
        service = HeatmapService(cache=cache, universes=universes, market_data=market_data)

        try:
            await universes.ensure_synced()
            uni_list = universes.list_universes()
            print(f"Synced {len(uni_list)} universes.", flush=True)

            # Pull live quotes for NSE All Stocks (750+ equities) first, then ensure each index is populated
            try:
                await market_data.refresh_live_quotes("NSE All Stocks")
            except Exception as exc:
                print(f"Warning refreshing NSE All Stocks: {type(exc).__name__}: {exc}", flush=True)

            members_by_u: dict[str, list[str]] = {}
            stocks_by_sym: dict[str, dict] = {}
            status = service.get_status()
            metrics = {"size": SIZE_METRICS, "color": COLOR_METRICS}

            for u in uni_list:
                uid = u.get("id") or u.get("name")
                if not uid:
                    continue
                try:
                    resolved, secs = await service.ensure_universe_quotes(uid)
                except Exception as exc:
                    print(f"  Skip {uid}: {type(exc).__name__}: {exc}", flush=True)
                    continue
                if not secs:
                    continue
                syms = [s["symbol"] for s in secs if s.get("symbol")]
                members_by_u[resolved] = syms
                for s in secs:
                    if s.get("symbol"):
                        stocks_by_sym[s["symbol"]] = s

                status = dict(service.get_status())
                status["feedState"] = "SNAPSHOT" if status.get("feedState") == "LIVE" else status.get("feedState")
                status["delayLabel"] = "Static saved snapshot — connect live backend for 1s updates"
                metrics = service.get_supported_metrics(resolved)
                slug = re.sub(r"[^A-Za-z0-9]+", "_", resolved)
                payload = {
                    "universe": resolved,
                    "totalUniverseCount": len(secs),
                    "matchedCount": len(secs),
                    "securities": secs,
                    "sectors": service.aggregate_sectors(secs, "sector"),
                    "industries": service.aggregate_sectors(secs, "industry"),
                    "status": status,
                    "metrics": metrics,
                }
                (out_dir / f"universe-{slug}.json").write_text(
                    json.dumps(payload, separators=(",", ":")), encoding="utf-8"
                )
                print(f"  Wrote universe-{slug}.json ({len(secs)} stocks)", flush=True)

            if len(stocks_by_sym) < 40:
                print(f"ERROR: Only {len(stocks_by_sym)} stocks retrieved; keeping existing snapshot bundle.", flush=True)
                return 1

            status = dict(service.get_status())
            status["feedState"] = "SNAPSHOT" if status.get("feedState") == "LIVE" else status.get("feedState")
            status["delayLabel"] = "Static saved snapshot — connect live backend for 1s updates"
            (out_dir / "universes.json").write_text(
                json.dumps({"universes": uni_list, "status": status}, separators=(",", ":")),
                encoding="utf-8",
            )
            bundle = {
                "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z",
                "status": status,
                "metrics": metrics,
                "universes": uni_list,
                "membersByUniverse": members_by_u,
                "stocksBySymbol": stocks_by_sym,
            }
            bundle_path.write_text(
                "window.IWSMHeatmapBundle=" + json.dumps(bundle, separators=(",", ":")) + ";\n",
                encoding="utf-8",
            )
            print(
                f"Heatmap bundle refreshed: {len(stocks_by_sym)} stocks across {len(members_by_u)} universes "
                f"(exchangeTimestamp={status.get('exchangeTimestamp')})",
                flush=True,
            )
            return 0
        finally:
            try:
                await market_data.aclose()
            except Exception:
                pass
            try:
                await universes.aclose()
            except Exception:
                pass


if __name__ == "__main__":
    raise SystemExit(asyncio.run(build_snapshots()))
