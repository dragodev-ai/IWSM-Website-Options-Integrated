"""Fetch real verified multi-market OHLCV candles and write static snapshot for GitHub Pages fallback."""
from __future__ import annotations

import asyncio
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.charts.charts_router import ChartsDataService

SNAPSHOT_SYMBOLS = [
    # Indian indices & top liquid NSE stocks
    "NIFTY", "BANKNIFTY", "FINNIFTY", "SENSEX", "INDIAVIX",
    "RELIANCE", "TCS", "HDFCBANK", "ICICIBANK", "INFY",
    "SBIN", "BHARTIARTL", "LT", "BAJFINANCE", "M&M", "ITC",
    # Forex & Commodities
    "EURUSD", "GBPUSD", "USDINR", "USDJPY", "XAUUSD", "XAGUSD", "CRUDEOIL",
    # Global Equities & Indices
    "AAPL", "NVDA", "TSLA", "MSFT", "SPX", "NDX",
    # Crypto (live WS in browser, snapshot as fast seed)
    "BTCUSDT", "ETHUSDT", "SOLUSDT",
]

SNAPSHOT_TFS = ("5m", "15m", "1d")


async def main() -> None:
    svc = ChartsDataService(root=ROOT)
    out: dict = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": "Verified Exchange Snapshot (Yahoo Finance / Binance)",
        "symbols": {},
        "quotes": {},
    }
    sem = asyncio.Semaphore(6)

    async def fetch_one(sym: str, tf: str) -> tuple[str, str, dict | None]:
        async with sem:
            try:
                lim = 150 if tf == "1d" else 110
                data = await svc.get_candles(sym, tf=tf, limit=lim)
                return sym, tf, data
            except Exception as exc:
                print(f"[WARN] {sym} {tf}: {exc}")
                return sym, tf, None

    tasks = [fetch_one(s, tf) for s in SNAPSHOT_SYMBOLS for tf in SNAPSHOT_TFS]
    results = await asyncio.gather(*tasks)
    for sym, tf, data in results:
        if not data or not data.get("candles"):
            continue
        entry = out["symbols"].setdefault(
            sym,
            {
                "symbol": data["symbol"],
                "name": data["name"],
                "market": data["market"],
                "exchange": data["exchange"],
                "currency": data["currency"],
                "timeframes": {},
            },
        )
        # Compact array format [t, o, h, l, c, v] to keep static asset light and fast
        entry["timeframes"][tf] = [
            [b["time"], b["open"], b["high"], b["low"], b["close"], b["volume"]]
            for b in data["candles"]
        ]
        if tf == "5m" or sym not in out["quotes"]:
            out["quotes"][sym] = {
                "symbol": data["symbol"],
                "name": data["name"],
                "market": data["market"],
                "exchange": data["exchange"],
                "currency": data["currency"],
                **data["quote"],
            }

    await svc.http.aclose()
    dest = ROOT / "assets" / "charts-cache" / "snapshot.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
    size_kb = dest.stat().st_size / 1024.0
    print(f"Wrote {dest} ({len(out['symbols'])} symbols, {size_kb:.1f} KB)")


if __name__ == "__main__":
    asyncio.run(main())
