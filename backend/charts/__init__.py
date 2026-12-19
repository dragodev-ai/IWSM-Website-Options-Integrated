"""Real-time multi-market charting backend router (India NSE/BSE, Forex, Commodities, Crypto, Global)."""
from .charts_router import install_charts, resolve_symbol, CATALOG

__all__ = ["install_charts", "resolve_symbol", "CATALOG"]
