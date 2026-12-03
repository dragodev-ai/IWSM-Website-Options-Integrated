"""Regression tests for IWSM Strategy Lab audit fixes."""
from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import httpx
from cryptography.fernet import Fernet

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from alice_service import PREFIX, create_app
from nse_live_chain import DEFAULT_LOT_SIZES, NSE_INDEX_SYMBOLS, NseLiveOptionChain


class AuditRegressionTests(unittest.IsolatedAsyncioTestCase):
    async def test_live_expiries_never_return_expired_minute_captures(self):
        with tempfile.TemporaryDirectory() as tmp:
            def broker_mock(req: httpx.Request):
                return httpx.Response(401, json={"stat": "Not_Ok", "emsg": "Session Expired"})

            app = create_app(
                {
                    "ALICEBLUE_APP_CODE": "APP",
                    "ALICEBLUE_API_SECRET": "SEC",
                    "ALICEBLUE_REDIRECT_URL": "http://127.0.0.1:4174" + PREFIX + "/auth/callback",
                    "ALICEBLUE_SESSION_ENCRYPTION_KEY": Fernet.generate_key().decode(),
                },
                str(Path(tmp) / "sessions.db"),
                httpx.MockTransport(broker_mock),
                local_owner_mode=False,
            )

            # Seed an expired past minute_capture in SnapshotStore
            app.state.snapshots.remember_minute_replay(
                {
                    "contracts": [
                        {
                            "timestamp": "2020-01-10T09:15",
                            "symbol": "NIFTY",
                            "expiry": "2020-01-16",
                            "type": "CE",
                            "strike": 12200,
                            "close": 50.0,
                            "lotSize": 75,
                        },
                        {
                            "timestamp": "2020-01-10T09:16",
                            "symbol": "NIFTY",
                            "expiry": "2020-01-16",
                            "type": "CE",
                            "strike": 12200,
                            "close": 51.0,
                            "lotSize": 75,
                        },
                    ],
                    "underlying": [
                        {"timestamp": "2020-01-10T09:15", "symbol": "NIFTY", "close": 12200.0},
                        {"timestamp": "2020-01-10T09:16", "symbol": "NIFTY", "close": 12205.0},
                    ],
                    "metadata": {"exchange": "nse_fo"},
                }
            )

            async def fake_public_expiries(underlying: str, exch: str = "nse_fo", as_of: str = ""):
                return ["29DEC30", "30JAN31"] if as_of == "" else ["29DEC30"]

            app.state.public_expiries = fake_public_expiries

            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1:4174"
            ) as cl:
                r = await cl.get(PREFIX + "/expiries", params={"underlying": "NIFTY", "exch": "nse_fo"})
                self.assertEqual(r.status_code, 200)
                body = r.json()
                self.assertNotIn("16JAN20", body["expiries"])
                self.assertNotIn("16JAN20", body["minuteExpiries"])
                self.assertIn("29DEC30", body["expiries"])

    async def test_underlying_candles_supports_3m_and_10m_intervals(self):
        with tempfile.TemporaryDirectory() as tmp:
            app = create_app(
                {
                    "ALICEBLUE_APP_CODE": "APP",
                    "ALICEBLUE_API_SECRET": "SEC",
                    "ALICEBLUE_REDIRECT_URL": "http://127.0.0.1:4174" + PREFIX + "/auth/callback",
                    "ALICEBLUE_SESSION_ENCRYPTION_KEY": Fernet.generate_key().decode(),
                },
                str(Path(tmp) / "sessions.db"),
                httpx.MockTransport(lambda req: httpx.Response(200, json={"stat": "Ok"})),
                local_owner_mode=False,
            )
            # Seed 10 minutes of genuine 1-min spot bars
            und = [
                {"timestamp": f"2026-10-15T09:{15 + i:02d}", "symbol": "INFY", "close": 1500.0 + i}
                for i in range(10)
            ]
            app.state.snapshots.remember_minute_replay(
                {
                    "contracts": [
                        {
                            "timestamp": u["timestamp"],
                            "symbol": "INFY",
                            "expiry": "2026-10-29",
                            "type": "CE",
                            "strike": 1500,
                            "close": 25.0 + idx * 0.2,
                            "lotSize": 400,
                        }
                        for idx, u in enumerate(und)
                    ],
                    "underlying": und,
                    "metadata": {"exchange": "nse_fo"},
                }
            )
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1:4174"
            ) as cl:
                for iv, expected_cnt in ((3, 4), (10, 1)):
                    r = await cl.get(
                        PREFIX + "/underlying-candles",
                        params={
                            "underlying": "INFY",
                            "exch": "nse_fo",
                            "start": "2026-10-15",
                            "end": "2026-10-15",
                            "interval": iv,
                        },
                    )
                    self.assertEqual(r.status_code, 200, f"interval={iv}: {r.text}")
                    j = r.json()
                    self.assertEqual(j["candleCount"], expected_cnt)

    async def test_nse_live_chain_honest_greeks_source_and_niftyfpi_index(self):
        self.assertIn("NIFTYFPI", NSE_INDEX_SYMBOLS)
        self.assertEqual(DEFAULT_LOT_SIZES["NIFTYFPI"], 1100)

        def nse_mock(req: httpx.Request):
            u = str(req.url)
            if "option-chain-v3" in u:
                return httpx.Response(
                    200,
                    json={
                        "records": {
                            "underlyingValue": 1425.5,
                            "data": [
                                {
                                    "strikePrice": 1420,
                                    "CE": {
                                        "lastPrice": 28.5,
                                        "buyPrice1": 28.4,
                                        "sellPrice1": 28.6,
                                        "openInterest": 1200,
                                        "changeinOpenInterest": 80,
                                        "totalTradedVolume": 450,
                                        "impliedVolatility": 18.4,
                                    },
                                }
                            ],
                        }
                    },
                )
            return httpx.Response(200, text="ok")

        client = NseLiveOptionChain(transport=httpx.MockTransport(nse_mock))
        ds = await client.snapshot_dataset("RELIANCE", "24NOV99")
        await client.aclose()
        ce = ds["contracts"][0]
        self.assertNotEqual(ce["greeksSource"], "exchange_nse")
        self.assertIn(ce["greeksSource"], ("calculated_bsm", "calculated_bsm_from_nse_iv"))
        self.assertEqual(ce["exchangeIv"], 18.4)

    def test_bhav_monte_carlo_deterministic_stdlib(self):
        script = ROOT / "tools" / "bhav-analysis.py"
        payload = json.dumps({"capital": 100000, "pnls": [2000, -1000, 1500, 3000, -500, 800]})
        proc = subprocess.run(
            [sys.executable, str(script)],
            input=payload,
            text=True,
            capture_output=True,
            check=True,
        )
        out = json.loads(proc.stdout)
        self.assertTrue(out["success"])
        rep = out["report"]
        self.assertEqual(rep["n_sims"], 1000)
        self.assertEqual(rep["n_trades"], 6)
        self.assertGreater(rep["prob_profit"], 50.0)


if __name__ == "__main__":
    unittest.main()
