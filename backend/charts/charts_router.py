"""Multi-market real-time OHLCV & quotes router (`/api/charts/*`).

Serves authentic market data with zero API keys required:
- Crypto: Binance public REST (`data-api.binance.vision` / `api.binance.com`)
- Indian NSE/BSE stocks & indices, Forex, Commodities, Global equities/indices:
  Yahoo Finance public v8 chart API (with optional live NSE quote overlay from
  `app.state.heatmap_cache` when fresher).

Zero fabricated bars or synthetic prices.
"""
from __future__ import annotations

import asyncio
import gzip
import json
import logging
import math
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import quote

import httpx
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import Response

logger = logging.getLogger("iwsm.charts")

CHARTS_PREFIX = "/api/charts"
SYMBOL_RE = re.compile(r"^[A-Za-z0-9^.=_\-&]{1,32}$")
VALID_TFS = {"1m", "3m", "5m", "15m", "30m", "1h", "4h", "1d", "1w", "1M"}

YAHOO_TF_MAP: dict[str, tuple[str, str, int]] = {
    # tf: (yahoo_interval, yahoo_range, resample_seconds_or_0)
    "1m": ("1m", "5d", 0),
    "3m": ("1m", "5d", 180),
    "5m": ("5m", "1mo", 0),
    "15m": ("15m", "1mo", 0),
    "30m": ("30m", "1mo", 0),
    "1h": ("60m", "6mo", 0),
    "4h": ("60m", "6mo", 14400),
    "1d": ("1d", "2y", 0),
    "1w": ("1wk", "5y", 0),
    "1M": ("1mo", "10y", 0),
}

BINANCE_TF_MAP: dict[str, str] = {
    "1m": "1m",
    "3m": "3m",
    "5m": "5m",
    "15m": "15m",
    "30m": "30m",
    "1h": "1h",
    "4h": "4h",
    "1d": "1d",
    "1w": "1w",
    "1M": "1M",
}

YAHOO_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json,text/plain,*/*",
    "Accept-Language": "en-US,en;q=0.9",
}

# Curated multi-market catalog covering Indian indices/stocks, Forex, Commodities, Crypto & Global
CATALOG: list[dict[str, str]] = [
    # Indian Indices (NSE & BSE)
    {"symbol": "NIFTY", "name": "NIFTY 50 Index", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "^NSEI"},
    {"symbol": "BANKNIFTY", "name": "NIFTY Bank Index", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "^NSEBANK"},
    {"symbol": "FINNIFTY", "name": "NIFTY Financial Services", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "NIFTY_FIN_SERVICE.NS"},
    {"symbol": "MIDCPNIFTY", "name": "NIFTY Midcap Select", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "NIFTY_MID_SELECT.NS"},
    {"symbol": "SENSEX", "name": "BSE SENSEX 30", "market": "india", "exchange": "BSE", "currency": "INR", "provider": "yahoo", "ticker": "^BSESN"},
    {"symbol": "INDIAVIX", "name": "India VIX Volatility", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "^INDIAVIX"},
    {"symbol": "NIFTYIT", "name": "NIFTY IT Index", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "^CNXIT"},
    {"symbol": "NIFTYAUTO", "name": "NIFTY Auto Index", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "^CNXAUTO"},
    {"symbol": "NIFTYPHARMA", "name": "NIFTY Pharma Index", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "^CNXPHARMA"},
    {"symbol": "NIFTYMETAL", "name": "NIFTY Metal Index", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "^CNXMETAL"},
    {"symbol": "NIFTYFMCG", "name": "NIFTY FMCG Index", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "^CNXFMCG"},
    {"symbol": "NIFTYENERGY", "name": "NIFTY Energy Index", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "^CNXENERGY"},
    {"symbol": "NIFTYPSUBANK", "name": "NIFTY PSU Bank Index", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "^CNXPSUBANK"},
    {"symbol": "NIFTYREALTY", "name": "NIFTY Realty Index", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "^CNXREALTY"},
    # Top Indian Stocks (NSE)
    {"symbol": "RELIANCE", "name": "Reliance Industries Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "RELIANCE.NS"},
    {"symbol": "TCS", "name": "Tata Consultancy Services", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "TCS.NS"},
    {"symbol": "HDFCBANK", "name": "HDFC Bank Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "HDFCBANK.NS"},
    {"symbol": "ICICIBANK", "name": "ICICI Bank Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "ICICIBANK.NS"},
    {"symbol": "INFY", "name": "Infosys Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "INFY.NS"},
    {"symbol": "SBIN", "name": "State Bank of India", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "SBIN.NS"},
    {"symbol": "BHARTIARTL", "name": "Bharti Airtel Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "BHARTIARTL.NS"},
    {"symbol": "ITC", "name": "ITC Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "ITC.NS"},
    {"symbol": "LT", "name": "Larsen & Toubro Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "LT.NS"},
    {"symbol": "BAJFINANCE", "name": "Bajaj Finance Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "BAJFINANCE.NS"},
    {"symbol": "KOTAKBANK", "name": "Kotak Mahindra Bank", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "KOTAKBANK.NS"},
    {"symbol": "AXISBANK", "name": "Axis Bank Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "AXISBANK.NS"},
    {"symbol": "HINDUNILVR", "name": "Hindustan Unilever Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "HINDUNILVR.NS"},
    {"symbol": "MARUTI", "name": "Maruti Suzuki India Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "MARUTI.NS"},
    {"symbol": "SUNPHARMA", "name": "Sun Pharmaceutical Ind.", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "SUNPHARMA.NS"},
    {"symbol": "TMPV", "name": "Tata Motors Passenger Veh.", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "TMPV.NS"},
    {"symbol": "M&M", "name": "Mahindra & Mahindra Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "M&M.NS"},
    {"symbol": "NTPC", "name": "NTPC Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "NTPC.NS"},
    {"symbol": "TITAN", "name": "Titan Company Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "TITAN.NS"},
    {"symbol": "ADANIENT", "name": "Adani Enterprises Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "ADANIENT.NS"},
    {"symbol": "ADANIPORTS", "name": "Adani Ports & SEZ Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "ADANIPORTS.NS"},
    {"symbol": "WIPRO", "name": "Wipro Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "WIPRO.NS"},
    {"symbol": "HCLTECH", "name": "HCL Technologies Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "HCLTECH.NS"},
    {"symbol": "TATASTEEL", "name": "Tata Steel Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "TATASTEEL.NS"},
    {"symbol": "POWERGRID", "name": "Power Grid Corp of India", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "POWERGRID.NS"},
    {"symbol": "ULTRACEMCO", "name": "UltraTech Cement Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "ULTRACEMCO.NS"},
    {"symbol": "ASIANPAINT", "name": "Asian Paints Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "ASIANPAINT.NS"},
    {"symbol": "ONGC", "name": "Oil & Natural Gas Corp", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "ONGC.NS"},
    {"symbol": "COALINDIA", "name": "Coal India Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "COALINDIA.NS"},
    {"symbol": "JSWSTEEL", "name": "JSW Steel Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "JSWSTEEL.NS"},
    {"symbol": "BAJAJFINSV", "name": "Bajaj Finserv Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "BAJAJFINSV.NS"},
    {"symbol": "HAL", "name": "Hindustan Aeronautics Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "HAL.NS"},
    {"symbol": "BEL", "name": "Bharat Electronics Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "BEL.NS"},
    {"symbol": "TRENT", "name": "Trent Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "TRENT.NS"},
    {"symbol": "JIOFIN", "name": "Jio Financial Services", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "JIOFIN.NS"},
    {"symbol": "BSE", "name": "BSE Ltd", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "BSE.NS"},
    {"symbol": "MCX", "name": "Multi Commodity Exchange", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "MCX.NS"},
    {"symbol": "CDSL", "name": "Central Depository Services", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "CDSL.NS"},
    {"symbol": "DIXON", "name": "Dixon Technologies India", "market": "india", "exchange": "NSE", "currency": "INR", "provider": "yahoo", "ticker": "DIXON.NS"},
    # Crypto (Binance Live REST + Browser WebSocket)
    {"symbol": "BTCUSDT", "name": "Bitcoin / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "BTCUSDT"},
    {"symbol": "ETHUSDT", "name": "Ethereum / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "ETHUSDT"},
    {"symbol": "SOLUSDT", "name": "Solana / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "SOLUSDT"},
    {"symbol": "BNBUSDT", "name": "BNB / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "BNBUSDT"},
    {"symbol": "XRPUSDT", "name": "XRP / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "XRPUSDT"},
    {"symbol": "DOGEUSDT", "name": "Dogecoin / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "DOGEUSDT"},
    {"symbol": "ADAUSDT", "name": "Cardano / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "ADAUSDT"},
    {"symbol": "AVAXUSDT", "name": "Avalanche / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "AVAXUSDT"},
    {"symbol": "LINKUSDT", "name": "Chainlink / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "LINKUSDT"},
    {"symbol": "SUIUSDT", "name": "Sui / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "SUIUSDT"},
    {"symbol": "TONUSDT", "name": "Toncoin / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "TONUSDT"},
    {"symbol": "DOTUSDT", "name": "Polkadot / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "DOTUSDT"},
    {"symbol": "LTCUSDT", "name": "Litecoin / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "LTCUSDT"},
    {"symbol": "NEARUSDT", "name": "NEAR Protocol / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "NEARUSDT"},
    {"symbol": "TRXUSDT", "name": "TRON / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "TRXUSDT"},
    {"symbol": "PEPEUSDT", "name": "Pepe / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "PEPEUSDT"},
    {"symbol": "UNIUSDT", "name": "Uniswap / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "UNIUSDT"},
    {"symbol": "ATOMUSDT", "name": "Cosmos / Tether", "market": "crypto", "exchange": "BINANCE", "currency": "USDT", "provider": "binance", "ticker": "ATOMUSDT"},
    # Forex
    {"symbol": "EURUSD", "name": "Euro / US Dollar", "market": "forex", "exchange": "FX", "currency": "USD", "provider": "yahoo", "ticker": "EURUSD=X"},
    {"symbol": "GBPUSD", "name": "British Pound / US Dollar", "market": "forex", "exchange": "FX", "currency": "USD", "provider": "yahoo", "ticker": "GBPUSD=X"},
    {"symbol": "USDINR", "name": "US Dollar / Indian Rupee", "market": "forex", "exchange": "FX", "currency": "INR", "provider": "yahoo", "ticker": "USDINR=X"},
    {"symbol": "USDJPY", "name": "US Dollar / Japanese Yen", "market": "forex", "exchange": "FX", "currency": "JPY", "provider": "yahoo", "ticker": "USDJPY=X"},
    {"symbol": "AUDUSD", "name": "Australian Dollar / USD", "market": "forex", "exchange": "FX", "currency": "USD", "provider": "yahoo", "ticker": "AUDUSD=X"},
    {"symbol": "USDCAD", "name": "US Dollar / Canadian Dollar", "market": "forex", "exchange": "FX", "currency": "CAD", "provider": "yahoo", "ticker": "USDCAD=X"},
    {"symbol": "USDCHF", "name": "US Dollar / Swiss Franc", "market": "forex", "exchange": "FX", "currency": "CHF", "provider": "yahoo", "ticker": "USDCHF=X"},
    {"symbol": "NZDUSD", "name": "New Zealand Dollar / USD", "market": "forex", "exchange": "FX", "currency": "USD", "provider": "yahoo", "ticker": "NZDUSD=X"},
    {"symbol": "EURGBP", "name": "Euro / British Pound", "market": "forex", "exchange": "FX", "currency": "GBP", "provider": "yahoo", "ticker": "EURGBP=X"},
    {"symbol": "EURJPY", "name": "Euro / Japanese Yen", "market": "forex", "exchange": "FX", "currency": "JPY", "provider": "yahoo", "ticker": "EURJPY=X"},
    {"symbol": "GBPJPY", "name": "British Pound / Yen", "market": "forex", "exchange": "FX", "currency": "JPY", "provider": "yahoo", "ticker": "GBPJPY=X"},
    {"symbol": "EURINR", "name": "Euro / Indian Rupee", "market": "forex", "exchange": "FX", "currency": "INR", "provider": "yahoo", "ticker": "EURINR=X"},
    {"symbol": "GBPINR", "name": "British Pound / Rupee", "market": "forex", "exchange": "FX", "currency": "INR", "provider": "yahoo", "ticker": "GBPINR=X"},
    {"symbol": "DXY", "name": "US Dollar Index (DXY)", "market": "forex", "exchange": "ICE", "currency": "USD", "provider": "yahoo", "ticker": "DX-Y.NYB"},
    # Commodities / Metals / Energy
    {"symbol": "XAUUSD", "name": "Gold Futures (COMEX)", "market": "commodities", "exchange": "COMEX", "currency": "USD", "provider": "yahoo", "ticker": "GC=F"},
    {"symbol": "XAGUSD", "name": "Silver Futures (COMEX)", "market": "commodities", "exchange": "COMEX", "currency": "USD", "provider": "yahoo", "ticker": "SI=F"},
    {"symbol": "CRUDEOIL", "name": "WTI Crude Oil Futures", "market": "commodities", "exchange": "NYMEX", "currency": "USD", "provider": "yahoo", "ticker": "CL=F"},
    {"symbol": "BRENT", "name": "Brent Crude Oil Futures", "market": "commodities", "exchange": "ICE", "currency": "USD", "provider": "yahoo", "ticker": "BZ=F"},
    {"symbol": "NATGAS", "name": "Natural Gas Futures", "market": "commodities", "exchange": "NYMEX", "currency": "USD", "provider": "yahoo", "ticker": "NG=F"},
    {"symbol": "COPPER", "name": "Copper Futures (COMEX)", "market": "commodities", "exchange": "COMEX", "currency": "USD", "provider": "yahoo", "ticker": "HG=F"},
    # Global Equities & Indices
    {"symbol": "AAPL", "name": "Apple Inc.", "market": "global", "exchange": "NASDAQ", "currency": "USD", "provider": "yahoo", "ticker": "AAPL"},
    {"symbol": "NVDA", "name": "NVIDIA Corporation", "market": "global", "exchange": "NASDAQ", "currency": "USD", "provider": "yahoo", "ticker": "NVDA"},
    {"symbol": "MSFT", "name": "Microsoft Corporation", "market": "global", "exchange": "NASDAQ", "currency": "USD", "provider": "yahoo", "ticker": "MSFT"},
    {"symbol": "GOOGL", "name": "Alphabet Inc. (Class A)", "market": "global", "exchange": "NASDAQ", "currency": "USD", "provider": "yahoo", "ticker": "GOOGL"},
    {"symbol": "AMZN", "name": "Amazon.com Inc.", "market": "global", "exchange": "NASDAQ", "currency": "USD", "provider": "yahoo", "ticker": "AMZN"},
    {"symbol": "META", "name": "Meta Platforms Inc.", "market": "global", "exchange": "NASDAQ", "currency": "USD", "provider": "yahoo", "ticker": "META"},
    {"symbol": "TSLA", "name": "Tesla Inc.", "market": "global", "exchange": "NASDAQ", "currency": "USD", "provider": "yahoo", "ticker": "TSLA"},
    {"symbol": "AMD", "name": "Advanced Micro Devices", "market": "global", "exchange": "NASDAQ", "currency": "USD", "provider": "yahoo", "ticker": "AMD"},
    {"symbol": "AVGO", "name": "Broadcom Inc.", "market": "global", "exchange": "NASDAQ", "currency": "USD", "provider": "yahoo", "ticker": "AVGO"},
    {"symbol": "NFLX", "name": "Netflix Inc.", "market": "global", "exchange": "NASDAQ", "currency": "USD", "provider": "yahoo", "ticker": "NFLX"},
    {"symbol": "SPX", "name": "S&P 500 Index", "market": "global", "exchange": "INDEX", "currency": "USD", "provider": "yahoo", "ticker": "^GSPC"},
    {"symbol": "NDX", "name": "NASDAQ 100 Index", "market": "global", "exchange": "INDEX", "currency": "USD", "provider": "yahoo", "ticker": "^NDX"},
    {"symbol": "DJI", "name": "Dow Jones Industrial Avg", "market": "global", "exchange": "INDEX", "currency": "USD", "provider": "yahoo", "ticker": "^DJI"},
    {"symbol": "VIX", "name": "CBOE Volatility Index", "market": "global", "exchange": "CBOE", "currency": "USD", "provider": "yahoo", "ticker": "^VIX"},
    {"symbol": "N225", "name": "Nikkei 225 Index", "market": "global", "exchange": "TSE", "currency": "JPY", "provider": "yahoo", "ticker": "^N225"},
    {"symbol": "FTSE", "name": "FTSE 100 Index", "market": "global", "exchange": "LSE", "currency": "GBP", "provider": "yahoo", "ticker": "^FTSE"},
    {"symbol": "DAX", "name": "DAX Performance Index", "market": "global", "exchange": "XETRA", "currency": "EUR", "provider": "yahoo", "ticker": "^GDAXI"},
]

CATALOG_BY_SYMBOL: dict[str, dict[str, str]] = {item["symbol"].upper(): item for item in CATALOG}
SYMBOL_ALIASES: dict[str, str] = {
    "NIFTY50": "NIFTY",
    "NIFTY 50": "NIFTY",
    "NIFTY_50": "NIFTY",
    "NIFTYBANK": "BANKNIFTY",
    "NIFTY BANK": "BANKNIFTY",
    "TATAMOTORS": "TMPV",
    "ZOMATO": "ETERNAL",
    "BTC": "BTCUSDT",
    "ETH": "ETHUSDT",
    "SOL": "SOLUSDT",
    "GOLD": "XAUUSD",
    "SILVER": "XAGUSD",
    "WTI": "CRUDEOIL",
    "USOIL": "CRUDEOIL",
    "SP500": "SPX",
    "NASDAQ": "NDX",
    "DOW": "DJI",
}


def _finite(val: Any) -> float | None:
    if val is None or isinstance(val, bool):
        return None
    try:
        n = float(val)
        return n if math.isfinite(n) else None
    except (TypeError, ValueError):
        return None


def resolve_symbol(raw_symbol: str, market: str = "auto") -> dict[str, str]:
    """Resolve user-entered ticker into normalized metadata + upstream provider ticker."""
    sym_in = str(raw_symbol or "").strip().upper()
    sym_in = SYMBOL_ALIASES.get(sym_in, sym_in)
    if not sym_in or not SYMBOL_RE.fullmatch(sym_in):
        raise HTTPException(422, "Invalid chart symbol format")

    if sym_in in CATALOG_BY_SYMBOL:
        return dict(CATALOG_BY_SYMBOL[sym_in])

    mkt = str(market or "auto").strip().lower()
    if sym_in.endswith(("USDT", "USDC", "BUSD")) or mkt == "crypto":
        pair = sym_in if sym_in.endswith(("USDT", "USDC", "BUSD")) else f"{sym_in}USDT"
        return {
            "symbol": pair,
            "name": f"{pair[:-4]} / {pair[-4:]}",
            "market": "crypto",
            "exchange": "BINANCE",
            "currency": pair[-4:],
            "provider": "binance",
            "ticker": pair,
        }

    if sym_in.endswith(".NS"):
        base = sym_in[:-3]
        return {
            "symbol": base,
            "name": f"{base} (NSE)",
            "market": "india",
            "exchange": "NSE",
            "currency": "INR",
            "provider": "yahoo",
            "ticker": sym_in,
        }

    if sym_in.endswith(".BO"):
        base = sym_in[:-3]
        return {
            "symbol": sym_in,
            "name": f"{base} (BSE)",
            "market": "india",
            "exchange": "BSE",
            "currency": "INR",
            "provider": "yahoo",
            "ticker": sym_in,
        }

    if sym_in.endswith("=X") or mkt == "forex":
        clean = sym_in.replace("=X", "")
        ticker = sym_in if sym_in.endswith("=X") else f"{clean}=X"
        return {
            "symbol": clean,
            "name": f"{clean[:3]}/{clean[3:]}" if len(clean) == 6 else clean,
            "market": "forex",
            "exchange": "FX",
            "currency": clean[3:] if len(clean) == 6 else "USD",
            "provider": "yahoo",
            "ticker": ticker,
        }

    if sym_in.endswith("=F") or mkt == "commodities":
        return {
            "symbol": sym_in,
            "name": sym_in,
            "market": "commodities",
            "exchange": "FUTURES",
            "currency": "USD",
            "provider": "yahoo",
            "ticker": sym_in,
        }

    if sym_in.startswith("^") or mkt == "global":
        return {
            "symbol": sym_in,
            "name": sym_in,
            "market": "global",
            "exchange": "GLOBAL",
            "currency": "USD",
            "provider": "yahoo",
            "ticker": sym_in,
        }

    # Default unprefixed symbol -> Indian NSE equity (so any of the 747+ NSE stocks works seamlessly)
    return {
        "symbol": sym_in,
        "name": f"{sym_in} (NSE)",
        "market": "india",
        "exchange": "NSE",
        "currency": "INR",
        "provider": "yahoo",
        "ticker": f"{sym_in}.NS",
    }


def _resample_candles(bars: list[dict[str, Any]], bucket_sec: int) -> list[dict[str, Any]]:
    if bucket_sec <= 0 or not bars:
        return bars
    buckets: dict[int, dict[str, Any]] = {}
    for b in bars:
        t = int(b["time"])
        bt = t - (t % bucket_sec)
        cur = buckets.get(bt)
        if cur is None:
            buckets[bt] = {
                "time": bt,
                "open": b["open"],
                "high": b["high"],
                "low": b["low"],
                "close": b["close"],
                "volume": b.get("volume", 0.0),
            }
        else:
            cur["high"] = max(cur["high"], b["high"])
            cur["low"] = min(cur["low"], b["low"])
            cur["close"] = b["close"]
            cur["volume"] = round(cur["volume"] + b.get("volume", 0.0), 4)
    return [buckets[k] for k in sorted(buckets)]


def _parse_yahoo_chart(payload: dict[str, Any], resample_sec: int = 0) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    chart = payload.get("chart") or {}
    results = chart.get("result") or []
    if not results:
        err = (chart.get("error") or {}).get("description") or "No candle data returned by market feed"
        raise ValueError(err)
    res = results[0] or {}
    meta = res.get("meta") or {}
    timestamps = res.get("timestamp") or []
    quote_list = ((res.get("indicators") or {}).get("quote") or [{}])
    q = quote_list[0] or {}
    opens = q.get("open") or []
    highs = q.get("high") or []
    lows = q.get("low") or []
    closes = q.get("close") or []
    volumes = q.get("volume") or []

    dedup: dict[int, dict[str, Any]] = {}
    for i, ts in enumerate(timestamps):
        if ts is None:
            continue
        o = _finite(opens[i] if i < len(opens) else None)
        h = _finite(highs[i] if i < len(highs) else None)
        l = _finite(lows[i] if i < len(lows) else None)
        c = _finite(closes[i] if i < len(closes) else None)
        if o is None or h is None or l is None or c is None:
            continue
        v = _finite(volumes[i] if i < len(volumes) else 0.0) or 0.0
        t_int = int(ts)
        dedup[t_int] = {
            "time": t_int,
            "open": round(o, 6),
            "high": round(max(h, o, c), 6),
            "low": round(min(l, o, c), 6),
            "close": round(c, 6),
            "volume": round(max(0.0, v), 4),
        }

    bars = [dedup[k] for k in sorted(dedup)]
    if resample_sec > 0:
        bars = _resample_candles(bars, resample_sec)
    return bars, meta


def _parse_binance_klines(rows: list[Any]) -> list[dict[str, Any]]:
    dedup: dict[int, dict[str, Any]] = {}
    for row in rows:
        if not isinstance(row, (list, tuple)) or len(row) < 6:
            continue
        t_ms = _finite(row[0])
        o = _finite(row[1])
        h = _finite(row[2])
        l = _finite(row[3])
        c = _finite(row[4])
        v = _finite(row[5]) or 0.0
        if t_ms is None or o is None or h is None or l is None or c is None:
            continue
        t_int = int(t_ms // 1000)
        dedup[t_int] = {
            "time": t_int,
            "open": round(o, 8),
            "high": round(h, 8),
            "low": round(l, 8),
            "close": round(c, 8),
            "volume": round(max(0.0, v), 6),
        }
    return [dedup[k] for k in sorted(dedup)]


def _load_extra_india_symbols(root: Path) -> list[dict[str, str]]:
    extras: list[dict[str, str]] = []
    seen = set(CATALOG_BY_SYMBOL.keys())
    inst_path = root / "assets" / "market-cache" / "instruments.json"
    try:
        if inst_path.is_file():
            raw = json.loads(inst_path.read_text(encoding="utf-8"))
            groups = raw.get("instruments") or raw.get("nse_fo") or raw.get("NSE") or raw.get("underlyings") or []
            if isinstance(groups, dict):
                groups = list(groups.keys())
            for item in groups:
                if isinstance(item, dict):
                    exch = str(item.get("exchange") or "nse_fo").strip().lower()
                    if exch not in ("nse_fo", "nse"):
                        continue
                    sym = str(item.get("symbol") or "").strip().upper()
                    name = str(item.get("name") or item.get("underlying") or "").strip() or f"{sym} (NSE F&O)"
                else:
                    sym = str(item).strip().upper()
                    name = f"{sym} (NSE F&O)"
                if not sym or sym in seen or not SYMBOL_RE.fullmatch(sym):
                    continue
                seen.add(sym)
                extras.append({
                    "symbol": sym,
                    "name": name,
                    "market": "india",
                    "exchange": "NSE",
                    "currency": "INR",
                    "provider": "yahoo",
                    "ticker": f"{sym}.NS",
                })
    except Exception:
        pass
    return extras


def _gzip_or_json(req: Request, payload: dict[str, Any]) -> Response:
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    if "gzip" in (req.headers.get("accept-encoding") or "") and len(raw) > 2048:
        return Response(
            content=gzip.compress(raw, compresslevel=1),
            media_type="application/json",
            headers={"Content-Encoding": "gzip", "Cache-Control": "no-store"},
        )
    return Response(content=raw, media_type="application/json", headers={"Cache-Control": "no-store"})


class ChartsDataService:
    """Async market-data fetcher with short TTL caching for 1-second auto-refresh."""

    def __init__(self, root: Path, transport=None):
        self.root = root
        self.http = httpx.AsyncClient(
            timeout=httpx.Timeout(12.0, connect=5.0),
            headers=YAHOO_HEADERS,
            follow_redirects=True,
            transport=transport,
        )
        self._candle_cache: dict[tuple[str, str], tuple[float, dict[str, Any]]] = {}
        self._quote_cache: dict[str, tuple[float, dict[str, Any]]] = {}
        self._locks: dict[str, asyncio.Lock] = {}
        self.all_symbols: list[dict[str, str]] = [*CATALOG, *_load_extra_india_symbols(root)]

    def _lock_for(self, key: str) -> asyncio.Lock:
        lk = self._locks.get(key)
        if lk is None:
            lk = asyncio.Lock()
            self._locks[key] = lk
        return lk

    def search_symbols(self, q: str = "", category: str = "all", limit: int = 80, extra_nse: list[dict[str, Any]] | None = None) -> list[dict[str, str]]:
        cat = str(category or "all").strip().lower()
        query = str(q or "").strip().upper()
        pool = list(self.all_symbols)
        if extra_nse:
            seen = {s["symbol"] for s in pool}
            for sec in extra_nse:
                sym = str(sec.get("symbol") or "").strip().upper()
                if sym and sym not in seen and SYMBOL_RE.fullmatch(sym):
                    seen.add(sym)
                    pool.append({
                        "symbol": sym,
                        "name": str(sec.get("name") or f"{sym} (NSE)"),
                        "market": "india",
                        "exchange": "NSE",
                        "currency": "INR",
                        "provider": "yahoo",
                        "ticker": f"{sym}.NS",
                    })
        out: list[dict[str, str]] = []
        for item in pool:
            if cat and cat != "all" and item["market"] != cat:
                continue
            if query:
                hay = f"{item['symbol']} {item['name']} {item['exchange']} {item['ticker']}".upper()
                if query not in hay:
                    continue
            out.append(item)
            if len(out) >= limit:
                break
        if query and not out and SYMBOL_RE.fullmatch(query):
            # Allow direct lookup of any valid ticker (NSE, BSE .BO, Crypto USDT, Forex, US stock)
            out.append(resolve_symbol(query, cat if cat != "all" else "auto"))
        return out

    async def _fetch_binance_candles(self, info: dict[str, str], tf: str, limit: int) -> dict[str, Any]:
        interval = BINANCE_TF_MAP[tf]
        ticker = info["ticker"]
        lim = max(30, min(1000, int(limit)))
        last_err: Exception | None = None
        for host in ("https://data-api.binance.vision", "https://api.binance.com"):
            try:
                r = await self.http.get(
                    f"{host}/api/v3/klines",
                    params={"symbol": ticker, "interval": interval, "limit": lim},
                )
                if r.status_code == 200:
                    bars = _parse_binance_klines(r.json())
                    if bars:
                        last_bar = bars[-1]
                        prev_close = bars[-2]["close"] if len(bars) >= 2 else last_bar["open"]
                        chg = round(last_bar["close"] - prev_close, 8)
                        pct = round((chg / prev_close) * 100.0, 3) if prev_close else 0.0
                        return {
                            "symbol": info["symbol"],
                            "name": info["name"],
                            "market": info["market"],
                            "exchange": info["exchange"],
                            "currency": info["currency"],
                            "timeframe": tf,
                            "source": "Binance Live",
                            "isLive": True,
                            "updatedAt": datetime.now(timezone.utc).isoformat(),
                            "quote": {
                                "price": last_bar["close"],
                                "open": last_bar["open"],
                                "high": last_bar["high"],
                                "low": last_bar["low"],
                                "prevClose": prev_close,
                                "change": chg,
                                "changePct": pct,
                                "volume": last_bar["volume"],
                            },
                            "candles": bars,
                        }
            except Exception as exc:
                last_err = exc
                continue
        raise HTTPException(502, f"Unable to fetch Binance candles for {ticker}: {type(last_err).__name__ if last_err else 'upstream error'}")

    async def _fetch_yahoo_candles(self, info: dict[str, str], tf: str, limit: int) -> dict[str, Any]:
        y_interval, y_range, resample_sec = YAHOO_TF_MAP[tf]
        ticker = info["ticker"]
        encoded = quote(ticker, safe="")
        last_err: str = "upstream error"
        for host in ("https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"):
            try:
                r = await self.http.get(
                    f"{host}/v8/finance/chart/{encoded}",
                    params={"interval": y_interval, "range": y_range, "includePrePost": "false"},
                )
                if r.status_code != 200:
                    last_err = f"HTTP {r.status_code}"
                    continue
                bars, meta = _parse_yahoo_chart(r.json(), resample_sec=resample_sec)
                if not bars:
                    last_err = "No OHLC candles returned"
                    continue
                if limit and len(bars) > limit:
                    bars = bars[-limit:]
                last_bar = bars[-1]
                reg_price = _finite(meta.get("regularMarketPrice")) or last_bar["close"]
                prev_close = (
                    _finite(meta.get("chartPreviousClose"))
                    or _finite(meta.get("previousClose"))
                    or (bars[-2]["close"] if len(bars) >= 2 else last_bar["open"])
                )
                chg = round(reg_price - prev_close, 6) if prev_close is not None else 0.0
                pct = round((chg / prev_close) * 100.0, 3) if prev_close else 0.0
                now_ist = datetime.now(timezone(timedelta(hours=5, minutes=30)))
                ind_open = now_ist.weekday() < 5 and ('09:15' <= now_ist.strftime('%H:%M') <= '15:30')
                is_live_flag = ind_open if info["market"] == "india" else (info["market"] == "crypto" or now_ist.weekday() < 5)
                return {
                    "symbol": info["symbol"],
                    "name": str(meta.get("longName") or meta.get("shortName") or info["name"]),
                    "market": info["market"],
                    "exchange": str(meta.get("exchangeName") or info["exchange"]),
                    "currency": str(meta.get("currency") or info["currency"]),
                    "timeframe": tf,
                    "source": "Yahoo Finance Real-Time/Intraday",
                    "isLive": is_live_flag,
                    "updatedAt": datetime.now(timezone.utc).isoformat(),
                    "quote": {
                        "price": round(reg_price, 6),
                        "open": last_bar["open"],
                        "high": _finite(meta.get("regularMarketDayHigh")) or last_bar["high"],
                        "low": _finite(meta.get("regularMarketDayLow")) or last_bar["low"],
                        "prevClose": round(prev_close, 6) if prev_close is not None else None,
                        "change": chg,
                        "changePct": pct,
                        "volume": _finite(meta.get("regularMarketVolume")) or last_bar["volume"],
                    },
                    "candles": bars,
                }
            except Exception as exc:
                last_err = str(exc) or type(exc).__name__
                continue
        status_code = 404 if '404' in last_err or 'not found' in last_err.lower() else 502
        raise HTTPException(status_code, f"Unable to fetch market candles for {info['symbol']} ({last_err})")

    async def get_candles(
        self,
        raw_symbol: str,
        market: str = "auto",
        tf: str = "5m",
        limit: int = 500,
        heatmap_quotes: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        if tf not in VALID_TFS:
            raise HTTPException(422, f"Unsupported timeframe '{tf}'. Valid: {sorted(VALID_TFS)}")
        info = resolve_symbol(raw_symbol, market)
        cache_key = (info["ticker"], tf)
        ttl = 1.0 if tf in ("1m", "3m", "5m") else 3.0
        now = time.monotonic()
        cached = self._candle_cache.get(cache_key)
        if cached and (now - cached[0]) < ttl:
            return cached[1]

        async with self._lock_for(f"c:{info['ticker']}:{tf}"):
            now = time.monotonic()
            cached = self._candle_cache.get(cache_key)
            if cached and (now - cached[0]) < ttl:
                return cached[1]
            if info["provider"] == "binance":
                payload = await self._fetch_binance_candles(info, tf, limit)
            else:
                payload = await self._fetch_yahoo_candles(info, tf, limit)

            # Optionally enrich Indian NSE equity spot from live heatmap cache if authentic and non-zero
            if heatmap_quotes and info["market"] == "india":
                hq = heatmap_quotes.get(info["symbol"])
                if isinstance(hq, dict):
                    ltp = _finite(hq.get("price") or hq.get("ltp"))
                    pclose = _finite(hq.get("prevClose"))
                    if ltp and ltp > 0:
                        payload["quote"]["price"] = round(ltp, 2)
                        if pclose and pclose > 0:
                            payload["quote"]["prevClose"] = round(pclose, 2)
                            payload["quote"]["change"] = round(ltp - pclose, 2)
                            payload["quote"]["changePct"] = round(((ltp - pclose) / pclose) * 100.0, 2)
                        payload["source"] = "Yahoo Finance + NSE Live Quote"

            self._candle_cache[cache_key] = (time.monotonic(), payload)
            return payload

    async def get_single_quote(self, raw_symbol: str, heatmap_quotes: dict[str, Any] | None = None) -> dict[str, Any]:
        info = resolve_symbol(raw_symbol)
        sym = info["symbol"]
        now = time.monotonic()
        cached = self._quote_cache.get(sym)
        if cached and (now - cached[0]) < 2.0:
            return cached[1]

        if heatmap_quotes and info["market"] == "india" and isinstance(heatmap_quotes.get(sym), dict):
            hq = heatmap_quotes[sym]
            ltp = _finite(hq.get("price") or hq.get("ltp"))
            pct = _finite(hq.get("changePercent") or hq.get("pChange"))
            chg = _finite(hq.get("change"))
            if ltp and ltp > 0:
                q = {
                    "symbol": sym,
                    "name": info["name"],
                    "market": info["market"],
                    "exchange": info["exchange"],
                    "currency": info["currency"],
                    "price": round(ltp, 2),
                    "change": round(chg or 0.0, 2),
                    "changePct": round(pct or 0.0, 2),
                    "source": "NSE Live",
                }
                self._quote_cache[sym] = (now, q)
                return q

        try:
            if info["provider"] == "binance":
                for host in ("https://data-api.binance.vision", "https://api.binance.com"):
                    r = await self.http.get(f"{host}/api/v3/ticker/24hr", params={"symbol": info["ticker"]})
                    if r.status_code == 200:
                        d = r.json()
                        price = _finite(d.get("lastPrice"))
                        chg = _finite(d.get("priceChange")) or 0.0
                        pct = _finite(d.get("priceChangePercent")) or 0.0
                        if price is not None:
                            q = {
                                "symbol": sym,
                                "name": info["name"],
                                "market": info["market"],
                                "exchange": info["exchange"],
                                "currency": info["currency"],
                                "price": round(price, 8),
                                "change": round(chg, 8),
                                "changePct": round(pct, 2),
                                "source": "Binance Live",
                            }
                            self._quote_cache[sym] = (time.monotonic(), q)
                            return q
            else:
                encoded = quote(info["ticker"], safe="")
                r = await self.http.get(
                    f"https://query1.finance.yahoo.com/v8/finance/chart/{encoded}",
                    params={"interval": "1d", "range": "5d"},
                )
                if r.status_code == 200:
                    bars, meta = _parse_yahoo_chart(r.json())
                    price = _finite(meta.get("regularMarketPrice")) or (bars[-1]["close"] if bars else None)
                    prev = (
                        _finite(meta.get("chartPreviousClose"))
                        or _finite(meta.get("previousClose"))
                        or (bars[-2]["close"] if len(bars) >= 2 else None)
                    )
                    if price is not None:
                        chg = round(price - prev, 6) if prev else 0.0
                        pct = round((chg / prev) * 100.0, 2) if prev else 0.0
                        q = {
                            "symbol": sym,
                            "name": info["name"],
                            "market": info["market"],
                            "exchange": info["exchange"],
                            "currency": str(meta.get("currency") or info["currency"]),
                            "price": round(price, 6),
                            "change": chg,
                            "changePct": pct,
                            "source": "Yahoo Finance",
                        }
                        self._quote_cache[sym] = (time.monotonic(), q)
                        return q
        except Exception:
            pass
        return {
            "symbol": sym,
            "name": info["name"],
            "market": info["market"],
            "exchange": info["exchange"],
            "currency": info["currency"],
            "price": None,
            "change": None,
            "changePct": None,
            "source": "unavailable",
        }


def install_charts(app: FastAPI, transport=None) -> ChartsDataService:
    root = Path(__file__).resolve().parent.parent.parent
    service = ChartsDataService(root=root, transport=transport)
    app.state.charts_service = service

    def _heatmap_quote_map() -> dict[str, Any]:
        hm_cache = getattr(app.state, "heatmap_cache", None)
        if not hm_cache:
            return {}
        try:
            raw = getattr(hm_cache, "latest_quotes", None)
            if isinstance(raw, dict):
                return raw
        except Exception:
            pass
        return {}

    def _heatmap_securities_list() -> list[dict[str, Any]]:
        hm_cache = getattr(app.state, "heatmap_cache", None)
        if not hm_cache:
            return []
        try:
            raw = getattr(hm_cache, "latest_quotes", None)
            if isinstance(raw, dict):
                return list(raw.values())
        except Exception:
            pass
        return []

    @app.get(CHARTS_PREFIX + "/health")
    async def charts_health() -> dict[str, Any]:
        return {
            "ok": True,
            "providers": ["binance", "yahoo", "nse_live_overlay"],
            "catalogCount": len(service.all_symbols),
            "timeframes": sorted(VALID_TFS),
        }

    @app.get(CHARTS_PREFIX + "/symbols")
    async def charts_symbols(
        q: str = Query(""),
        category: str = Query("all"),
        limit: int = Query(80, ge=1, le=300),
    ) -> dict[str, Any]:
        items = service.search_symbols(q=q, category=category, limit=limit, extra_nse=_heatmap_securities_list())
        return {"count": len(items), "symbols": items}

    @app.get(CHARTS_PREFIX + "/candles")
    async def charts_candles(
        req: Request,
        symbol: str = Query("NIFTY"),
        market: str = Query("auto"),
        tf: str = Query("5m"),
        limit: int = Query(500, ge=20, le=1000),
    ) -> Response:
        payload = await service.get_candles(
            raw_symbol=symbol,
            market=market,
            tf=tf,
            limit=limit,
            heatmap_quotes=_heatmap_quote_map(),
        )
        return _gzip_or_json(req, payload)

    @app.get(CHARTS_PREFIX + "/quotes")
    async def charts_quotes(
        symbols: str = Query("NIFTY,BANKNIFTY,RELIANCE,TCS,HDFCBANK,BTCUSDT,ETHUSDT,SOLUSDT,EURUSD,USDINR,XAUUSD,AAPL,NVDA"),
    ) -> dict[str, Any]:
        sym_list = [s.strip() for s in symbols.split(",") if s.strip()][:30]
        if not sym_list:
            return {"quotes": [], "updatedAt": datetime.now(timezone.utc).isoformat()}
        hm = _heatmap_quote_map()
        tasks = [service.get_single_quote(sym, heatmap_quotes=hm) for sym in sym_list]
        results = await asyncio.gather(*tasks, return_exceptions=False)
        return {
            "count": len(results),
            "quotes": results,
            "updatedAt": datetime.now(timezone.utc).isoformat(),
        }

    return service
