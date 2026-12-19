"""Unit tests for `/api/charts/*` multi-market charting router."""
from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

import httpx
from fastapi import FastAPI
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.charts.charts_router import install_charts, resolve_symbol


def _mock_transport() -> httpx.MockTransport:
    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if "binance" in url and "/api/v3/klines" in url:
            rows = [
                [1700000000000 + i * 300000, "95000.5", "95250.0", "94800.0", str(95100.0 + i * 10), "125.4"]
                for i in range(10)
            ]
            return httpx.Response(200, json=rows)
        if "binance" in url and "/api/v3/ticker/24hr" in url:
            return httpx.Response(
                200,
                json={"symbol": "BTCUSDT", "lastPrice": "95500.25", "priceChange": "1200.50", "priceChangePercent": "1.27"},
            )
        if "finance.yahoo.com/v8/finance/chart" in url:
            ts = [1700000000 + i * 60 for i in range(12)]
            payload = {
                "chart": {
                    "result": [
                        {
                            "meta": {
                                "currency": "INR" if ".NS" in url or "NSE" in url else "USD",
                                "exchangeName": "NSI" if ".NS" in url or "NSE" in url else "CCY",
                                "shortName": "Mock Instrument",
                                "regularMarketPrice": 24850.75,
                                "chartPreviousClose": 24700.0,
                                "regularMarketDayHigh": 24910.0,
                                "regularMarketDayLow": 24650.0,
                                "regularMarketVolume": 120000,
                            },
                            "timestamp": ts,
                            "indicators": {
                                "quote": [
                                    {
                                        "open": [24710.0 + i for i in range(12)],
                                        "high": [24750.0 + i for i in range(12)],
                                        "low": [24690.0 + i for i in range(12)],
                                        "close": [24730.0 + i for i in range(12)],
                                        "volume": [10000 + i * 100 for i in range(12)],
                                    }
                                ]
                            },
                        }
                    ],
                    "error": None,
                }
            }
            return httpx.Response(200, json=payload)
        return httpx.Response(404, json={"error": "not mocked"})

    return httpx.MockTransport(handler)


def _client() -> TestClient:
    app = FastAPI()
    install_charts(app, transport=_mock_transport())
    return TestClient(app)


def test_resolve_symbol_markets():
    assert resolve_symbol("NIFTY")["ticker"] == "^NSEI"
    assert resolve_symbol("BANKNIFTY")["ticker"] == "^NSEBANK"
    assert resolve_symbol("SENSEX")["ticker"] == "^BSESN"
    assert resolve_symbol("RELIANCE")["ticker"] == "RELIANCE.NS"
    assert resolve_symbol("ZOMATO")["ticker"] == "ZOMATO.NS"
    assert resolve_symbol("RELIANCE.BO")["exchange"] == "BSE"
    assert resolve_symbol("BTCUSDT")["provider"] == "binance"
    assert resolve_symbol("EURUSD")["ticker"] == "EURUSD=X"
    assert resolve_symbol("XAUUSD")["ticker"] == "GC=F"
    assert resolve_symbol("AAPL")["market"] == "global"


def test_charts_health_and_symbols():
    c = _client()
    r = c.get("/api/charts/health")
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["catalogCount"] >= 80

    r_sym = c.get("/api/charts/symbols", params={"category": "forex", "q": "INR"})
    assert r_sym.status_code == 200
    syms = [s["symbol"] for s in r_sym.json()["symbols"]]
    assert "USDINR" in syms


def test_charts_candles_india_crypto_and_resample():
    c = _client()
    r_nifty = c.get("/api/charts/candles", params={"symbol": "NIFTY", "tf": "3m"})
    assert r_nifty.status_code == 200
    d = r_nifty.json()
    assert d["symbol"] == "NIFTY"
    assert d["exchange"] == "NSI"
    assert len(d["candles"]) >= 4
    times = [b["time"] for b in d["candles"]]
    assert times == sorted(set(times))

    r_btc = c.get("/api/charts/candles", params={"symbol": "BTCUSDT", "tf": "5m"})
    assert r_btc.status_code == 200
    db = r_btc.json()
    assert db["provider"] if "provider" in db else db["source"] == "Binance Live"
    assert len(db["candles"]) == 10

    r_bad_tf = c.get("/api/charts/candles", params={"symbol": "NIFTY", "tf": "99x"})
    assert r_bad_tf.status_code == 422


def test_charts_batch_quotes():
    c = _client()
    r = c.get("/api/charts/quotes", params={"symbols": "NIFTY,BTCUSDT,EURUSD"})
    assert r.status_code == 200
    quotes = {q["symbol"]: q for q in r.json()["quotes"]}
    assert quotes["NIFTY"]["price"] == 24850.75
    assert quotes["BTCUSDT"]["price"] == 95500.25
    assert quotes["EURUSD"]["price"] == 24850.75


class ChartsRouterUnitTests(unittest.TestCase):
    def test_resolve(self):
        test_resolve_symbol_markets()

    def test_health_and_symbols(self):
        test_charts_health_and_symbols()

    def test_candles(self):
        test_charts_candles_india_crypto_and_resample()

    def test_quotes(self):
        test_charts_batch_quotes()


if __name__ == "__main__":
    unittest.main()
