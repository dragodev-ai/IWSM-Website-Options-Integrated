/* IWSM TradingView-Alternative Multi-Market Chart Terminal
 * Powered by TradingView Lightweight Charts (Apache-2.0).
 * Real-time feeds:
 *   - Crypto: Direct Binance REST + Live WebSocket klines + Live @aggTrade Order Flow Tape (24/7 even on static GitHub Pages)
 *   - India NSE/BSE, Forex, Commodities, Global: Live FastAPI `/api/charts/*` (1s refresh) + Verified real snapshot fallback
 */
(function () {
  'use strict';

  const HOST_ID = 'market-charts';
  const TIMEFRAMES = [
    { id: '1m', label: '1m' },
    { id: '3m', label: '3m' },
    { id: '5m', label: '5m' },
    { id: '15m', label: '15m' },
    { id: '30m', label: '30m' },
    { id: '1h', label: '1H' },
    { id: '4h', label: '4H' },
    { id: '1d', label: '1D' },
    { id: '1w', label: '1W' },
    { id: '1M', label: '1M' },
  ];

  const CHART_TYPES = [
    { id: 'candles', label: 'Candles' },
    { id: 'hollow', label: 'Hollow' },
    { id: 'heikin', label: 'Heikin Ashi' },
    { id: 'bars', label: 'OHLC Bars' },
    { id: 'line', label: 'Line' },
    { id: 'area', label: 'Area' },
    { id: 'baseline', label: 'Baseline' },
  ];

  const DEFAULT_CATALOG = [
    // India NSE & BSE
    { symbol: 'NIFTY', name: 'NIFTY 50 Index', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'BANKNIFTY', name: 'NIFTY Bank Index', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'FINNIFTY', name: 'NIFTY Financial Services', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'SENSEX', name: 'BSE SENSEX 30', market: 'india', exchange: 'BSE', currency: 'INR' },
    { symbol: 'INDIAVIX', name: 'India VIX Volatility', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'RELIANCE', name: 'Reliance Industries Ltd', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'TCS', name: 'Tata Consultancy Services', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'INFY', name: 'Infosys Ltd', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'SBIN', name: 'State Bank of India', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'BHARTIARTL', name: 'Bharti Airtel Ltd', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'LT', name: 'Larsen & Toubro Ltd', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'BAJFINANCE', name: 'Bajaj Finance Ltd', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'M&M', name: 'Mahindra & Mahindra Ltd', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'ITC', name: 'ITC Ltd', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'SUNPHARMA', name: 'Sun Pharmaceutical Ind.', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'MARUTI', name: 'Maruti Suzuki India', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'HAL', name: 'Hindustan Aeronautics', market: 'india', exchange: 'NSE', currency: 'INR' },
    { symbol: 'ADANIENT', name: 'Adani Enterprises Ltd', market: 'india', exchange: 'NSE', currency: 'INR' },
    // Crypto (24/7 Live Binance WebSocket!)
    { symbol: 'BTCUSDT', name: 'Bitcoin / Tether', market: 'crypto', exchange: 'BINANCE', currency: 'USDT' },
    { symbol: 'ETHUSDT', name: 'Ethereum / Tether', market: 'crypto', exchange: 'BINANCE', currency: 'USDT' },
    { symbol: 'SOLUSDT', name: 'Solana / Tether', market: 'crypto', exchange: 'BINANCE', currency: 'USDT' },
    { symbol: 'BNBUSDT', name: 'BNB / Tether', market: 'crypto', exchange: 'BINANCE', currency: 'USDT' },
    { symbol: 'XRPUSDT', name: 'XRP / Tether', market: 'crypto', exchange: 'BINANCE', currency: 'USDT' },
    { symbol: 'DOGEUSDT', name: 'Dogecoin / Tether', market: 'crypto', exchange: 'BINANCE', currency: 'USDT' },
    { symbol: 'ADAUSDT', name: 'Cardano / Tether', market: 'crypto', exchange: 'BINANCE', currency: 'USDT' },
    { symbol: 'AVAXUSDT', name: 'Avalanche / Tether', market: 'crypto', exchange: 'BINANCE', currency: 'USDT' },
    { symbol: 'LINKUSDT', name: 'Chainlink / Tether', market: 'crypto', exchange: 'BINANCE', currency: 'USDT' },
    { symbol: 'SUIUSDT', name: 'Sui / Tether', market: 'crypto', exchange: 'BINANCE', currency: 'USDT' },
    // Forex
    { symbol: 'EURUSD', name: 'Euro / US Dollar', market: 'forex', exchange: 'FX', currency: 'USD' },
    { symbol: 'GBPUSD', name: 'British Pound / USD', market: 'forex', exchange: 'FX', currency: 'USD' },
    { symbol: 'USDINR', name: 'US Dollar / Indian Rupee', market: 'forex', exchange: 'FX', currency: 'INR' },
    { symbol: 'USDJPY', name: 'US Dollar / Japanese Yen', market: 'forex', exchange: 'FX', currency: 'JPY' },
    { symbol: 'AUDUSD', name: 'Australian Dollar / USD', market: 'forex', exchange: 'FX', currency: 'USD' },
    { symbol: 'EURINR', name: 'Euro / Indian Rupee', market: 'forex', exchange: 'FX', currency: 'INR' },
    { symbol: 'GBPINR', name: 'British Pound / Rupee', market: 'forex', exchange: 'FX', currency: 'INR' },
    // Commodities / Metals
    { symbol: 'XAUUSD', name: 'Gold Futures (COMEX)', market: 'commodities', exchange: 'COMEX', currency: 'USD' },
    { symbol: 'XAGUSD', name: 'Silver Futures (COMEX)', market: 'commodities', exchange: 'COMEX', currency: 'USD' },
    { symbol: 'CRUDEOIL', name: 'WTI Crude Oil Futures', market: 'commodities', exchange: 'NYMEX', currency: 'USD' },
    { symbol: 'NATGAS', name: 'Natural Gas Futures', market: 'commodities', exchange: 'NYMEX', currency: 'USD' },
    // Global Stocks & Indices
    { symbol: 'AAPL', name: 'Apple Inc.', market: 'global', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'NVDA', name: 'NVIDIA Corporation', market: 'global', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'TSLA', name: 'Tesla Inc.', market: 'global', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'MSFT', name: 'Microsoft Corporation', market: 'global', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'GOOGL', name: 'Alphabet Inc.', market: 'global', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'AMZN', name: 'Amazon.com Inc.', market: 'global', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'META', name: 'Meta Platforms Inc.', market: 'global', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'SPX', name: 'S&P 500 Index', market: 'global', exchange: 'INDEX', currency: 'USD' },
    { symbol: 'NDX', name: 'NASDAQ 100 Index', market: 'global', exchange: 'INDEX', currency: 'USD' },
  ];

  const ALERTS_KEY = 'iwsm_tv_alerts_v1';
  const PREFS_KEY = 'iwsm_tv_prefs_v1';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtNum(v, currency) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—';
    const n = Number(v);
    const abs = Math.abs(n);
    if (currency === 'INR') {
      return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (abs >= 100) return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (abs >= 1) return n.toFixed(4);
    return n.toFixed(6);
  }

  function fmtPlain(v) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—';
    const n = Number(v);
    const abs = Math.abs(n);
    if (abs >= 1000) return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (abs >= 10) return n.toFixed(2);
    if (abs >= 1) return n.toFixed(4);
    return n.toFixed(6);
  }

  function fmtTimeShort(unixSec) {
    try {
      const d = new Date(unixSec * 1000);
      return d.toLocaleString('en-IN', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    } catch {
      return String(unixSec);
    }
  }

  function apiUrl(path) {
    if (window.IWSMLiveSync && typeof window.IWSMLiveSync.getApiBase === 'function') {
      const base = window.IWSMLiveSync.getApiBase() || '';
      return base + path;
    }
    return path;
  }

  function canUseLiveBackend() {
    if (window.IWSMLiveSync && typeof window.IWSMLiveSync.hasLiveBackend === 'function') {
      if (window.IWSMLiveSync.hasLiveBackend()) return true;
      if (window.IWSMLiveSync.getApiBase && window.IWSMLiveSync.getApiBase()) return true;
    }
    return /^(localhost|127\.0\.0\.1)$/i.test(location.hostname);
  }

  function inferMarket(sym) {
    const s = String(sym || '').toUpperCase();
    const found = DEFAULT_CATALOG.find(c => c.symbol === s);
    if (found) return found;
    if (s.endsWith('USDT') || s.endsWith('USDC')) {
      return { symbol: s, name: s.slice(0, -4) + ' / ' + s.slice(-4), market: 'crypto', exchange: 'BINANCE', currency: s.slice(-4) };
    }
    if (/^(EUR|GBP|USD|AUD|NZD|CAD|CHF|JPY)[A-Z]{3}$/.test(s)) {
      return { symbol: s, name: s.slice(0, 3) + '/' + s.slice(3), market: 'forex', exchange: 'FX', currency: s.slice(3) };
    }
    return { symbol: s, name: s + ' (NSE)', market: 'india', exchange: 'NSE', currency: 'INR' };
  }

  function getThemeColors() {
    const dark = document.documentElement.dataset.theme === 'dark';
    return dark ? {
      bg: '#0c1322',
      text: '#cbd5e1',
      grid: 'rgba(148, 163, 184, 0.08)',
      border: '#22304a',
      crosshair: '#64748b',
      up: '#10b981',
      dn: '#ef4444',
      accent: '#3b82f6',
    } : {
      bg: '#ffffff',
      text: '#334155',
      grid: 'rgba(15, 23, 42, 0.06)',
      border: '#dce3ec',
      crosshair: '#64748b',
      up: '#0d9468',
      dn: '#d93848',
      accent: '#1d57e8',
    };
  }

  // Main Controller
  const state = {
    mounted: false,
    symbol: 'NIFTY',
    symbolInfo: DEFAULT_CATALOG[0],
    tf: '5m',
    chartType: 'candles',
    scaleMode: 0, // 0=normal, 1=log, 2=percent
    indicators: ['ema21', 'vwap', 'volume'],
    subIndicators: ['rsi'],
    compareSymbol: null,
    splitMode: false,
    splitSymbol: 'BTCUSDT',
    rightOpen: true,
    rightTab: 'watchlist', // watchlist | tape | alerts
    wlCat: 'india',
    strategyOpen: false,
    strategyPreset: 'ema_cross',
    strategyResult: null,
    replayActive: false,
    replayIdx: 0,
    replayPlaying: false,
    replayTimer: null,
    replaySpeedMs: 450,
    bars: [],
    splitBars: [],
    catalog: [...DEFAULT_CATALOG],
    quotes: {},
    snapshotCache: null,
    feedMode: 'loading', // live-ws | live-1s | snapshot | error
    feedLabel: 'Loading...',
    alerts: [],
    tapeRows: [],
    tapeBuyVol: 0,
    tapeSellVol: 0,
    // Runtime instances
    mainChart: null,
    mainSeries: null,
    volSeries: null,
    compareSeries: null,
    overlaySeries: [],
    subCharts: {},
    splitChart: null,
    splitSeries: null,
    drawLayer: null,
    klineWs: null,
    tapeWs: null,
    pollUnreg: null,
    resizeObs: null,
    toastTimer: null,
    modalMode: null, // symbol | compare | split | indicators
  };

  function loadPrefs() {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      if (p.symbol) state.symbol = String(p.symbol).toUpperCase();
      if (p.tf && TIMEFRAMES.some(t => t.id === p.tf)) state.tf = p.tf;
      if (p.chartType && CHART_TYPES.some(c => c.id === p.chartType)) state.chartType = p.chartType;
      if (Array.isArray(p.indicators)) state.indicators = p.indicators;
      if (Array.isArray(p.subIndicators)) state.subIndicators = p.subIndicators;
    } catch {}
    try {
      const a = JSON.parse(localStorage.getItem(ALERTS_KEY) || '[]');
      if (Array.isArray(a)) state.alerts = a;
    } catch {}
    state.symbolInfo = inferMarket(state.symbol);
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        symbol: state.symbol,
        tf: state.tf,
        chartType: state.chartType,
        indicators: state.indicators,
        subIndicators: state.subIndicators,
      }));
    } catch {}
  }

  function saveAlerts() {
    try { localStorage.setItem(ALERTS_KEY, JSON.stringify(state.alerts.slice(-40))); } catch {}
  }

  // Data Fetchers (100% real market data)
  async function loadSnapshotFile() {
    if (state.snapshotCache) return state.snapshotCache;
    try {
      const r = await fetch('assets/charts-cache/snapshot.json?v=20270102-v2', { cache: 'no-cache' });
      if (r.ok) {
        state.snapshotCache = await r.json();
        if (state.snapshotCache && state.snapshotCache.quotes) {
          Object.assign(state.quotes, state.snapshotCache.quotes);
        }
        return state.snapshotCache;
      }
    } catch {}
    return null;
  }

  async function fetchBinanceKlinesDirect(symbol, tf, limit = 500) {
    const hosts = ['https://data-api.binance.vision', 'https://api.binance.com'];
    for (const host of hosts) {
      try {
        const u = `${host}/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(tf)}&limit=${limit}`;
        const r = await fetch(u, { cache: 'no-store' });
        if (!r.ok) continue;
        const rows = await r.json();
        if (!Array.isArray(rows) || !rows.length) continue;
        const bars = rows.map(row => ({
          time: Math.floor(Number(row[0]) / 1000),
          open: Number(row[1]),
          high: Number(row[2]),
          low: Number(row[3]),
          close: Number(row[4]),
          volume: Number(row[5]) || 0,
        })).filter(b => Number.isFinite(b.time) && Number.isFinite(b.close));
        if (bars.length) {
          return { bars, source: 'Binance Real-Time WebSocket', isLive: true, mode: 'live-ws' };
        }
      } catch {}
    }
    // Coinbase public REST fallback for major USD pairs
    try {
      const base = symbol.replace(/USDT$|USDC$/i, '');
      const granMap = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '1d': 86400 };
      const gran = granMap[tf] || 300;
      const r = await fetch(`https://api.exchange.coinbase.com/products/${encodeURIComponent(base)}-USD/candles?granularity=${gran}`);
      if (r.ok) {
        const rows = await r.json();
        if (Array.isArray(rows) && rows.length) {
          const bars = rows.map(row => ({
            time: Number(row[0]), low: Number(row[1]), high: Number(row[2]), open: Number(row[3]), close: Number(row[4]), volume: Number(row[5]) || 0,
          })).sort((a, b) => a.time - b.time);
          return { bars, source: 'Coinbase Real-Time REST', isLive: true, mode: 'live-1s' };
        }
      }
    } catch {}
    return null;
  }

  async function fetchBackendCandles(symbol, market, tf, limit = 500) {
    if (window.IWSMLiveSync?.probeBackend && !window.IWSMLiveSync.getStatus?.()?.probed) {
      await window.IWSMLiveSync.probeBackend(false);
    }
    if (!canUseLiveBackend()) return null;
    try {
      const url = apiUrl(`/api/charts/candles?symbol=${encodeURIComponent(symbol)}&market=${encodeURIComponent(market || 'auto')}&tf=${encodeURIComponent(tf)}&limit=${limit}`);
      const r = await fetch(url, { cache: 'no-store', credentials: 'omit' });
      if (!r.ok) return null;
      const data = await r.json();
      if (data && Array.isArray(data.candles) && data.candles.length) {
        if (data.quote) {
          state.quotes[symbol] = {
            symbol: data.symbol || symbol,
            name: data.name || symbol,
            market: data.market || market,
            exchange: data.exchange || '',
            currency: data.currency || 'INR',
            ...data.quote,
          };
        }
        return {
          bars: data.candles,
          source: data.source || 'Live Market Feed',
          isLive: Boolean(data.isLive),
          mode: data.isLive ? 'live-1s' : 'closed',
          meta: data,
        };
      }
    } catch {}
    return null;
  }

  async function fetchSnapshotCandles(symbol, tf) {
    const snap = await loadSnapshotFile();
    if (snap && snap.symbols && snap.symbols[symbol]) {
      const entry = snap.symbols[symbol];
      const usedTf = entry.timeframes[tf] ? tf : (entry.timeframes['5m'] ? '5m' : entry.timeframes['15m'] ? '15m' : '1d');
      const raw = entry.timeframes[usedTf];
      if (Array.isArray(raw) && raw.length) {
        const bars = raw.map(arr => ({
          time: Number(arr[0]), open: Number(arr[1]), high: Number(arr[2]), low: Number(arr[3]), close: Number(arr[4]), volume: Number(arr[5]) || 0,
        }));
        return {
          bars,
          source: `Verified Snapshot (${snap.generatedAt ? snap.generatedAt.slice(0, 16).replace('T', ' ') + ' UTC' : 'Archive'})`,
          isLive: false,
          mode: 'snapshot',
          fallbackTf: usedTf !== tf ? usedTf : '',
        };
      }
    }
    // Fallback for all 226+ NSE F&O symbols using real EOD archive
    try {
      const r = await fetch('assets/market-cache/iv-eod-history.json?v=20270102-v2', { cache: 'no-cache' });
      if (r.ok) {
        const eod = await r.json();
        const symKey = symbol === 'TATAMOTORS' && !(eod?.symbols?.[symbol]) ? 'TMPV' : symbol;
        const rows = (eod && eod.symbols && eod.symbols[symKey]) || (eod && eod[symKey]);
        if (Array.isArray(rows) && rows.length) {
          const bars = rows.map(row => {
            if (Array.isArray(row)) {
              const t = Math.floor(Date.parse(String(row[0]) + 'T00:00:00Z') / 1000);
              const o = Number(row[1]), h = Number(row[2]), l = Number(row[3]), c = Number(row[4]);
              return { time: t, open: o || c, high: h || Math.max(o || c, c), low: l || Math.min(o || c, c), close: c, volume: 0 };
            }
            const t = Math.floor(new Date(row.date || row.d).getTime() / 1000);
            const c = Number(row.spot || row.close || row.c);
            const o = Number(row.open || c);
            const h = Number(row.high || Math.max(o, c));
            const l = Number(row.low || Math.min(o, c));
            return { time: t, open: o, high: h, low: l, close: c, volume: Number(row.volume || 0) };
          }).filter(b => Number.isFinite(b.time) && Number.isFinite(b.close) && b.close > 0).sort((a, b) => a.time - b.time);
          if (bars.length) {
            return { bars, source: 'Verified NSE EOD Archive', isLive: false, mode: 'snapshot' };
          }
        }
      }
    } catch {}
    return null;
  }

  async function loadCandlesFor(symbol, tf, info) {
    const meta = info || inferMarket(symbol);
    // Crypto always streams directly from Binance in real-time (works even on GitHub Pages!)
    if (meta.market === 'crypto') {
      const direct = await fetchBinanceKlinesDirect(meta.symbol, tf, 500);
      if (direct) return direct;
    }
    // India, Forex, Commodities, Global -> Live FastAPI backend if connected
    const live = await fetchBackendCandles(meta.symbol, meta.market, tf, 500);
    if (live) return live;
    // Verified real snapshot fallback
    const snap = await fetchSnapshotCandles(meta.symbol, tf);
    if (snap) return snap;
    return null;
  }

  // Live Binance WebSockets (Klines + AggTrade Order Flow Tape)
  function closeWebSockets() {
    if (state.klineWs) { try { state.klineWs.close(); } catch {} state.klineWs = null; }
    if (state.tapeWs) { try { state.tapeWs.close(); } catch {} state.tapeWs = null; }
  }

  function connectBinanceStreams(symbol, tf) {
    closeWebSockets();
    const sLow = symbol.toLowerCase();
    const klineUrl = `wss://data-stream.binance.vision/ws/${sLow}@kline_${tf}`;
    try {
      const ws = new WebSocket(klineUrl);
      state.klineWs = ws;
      ws.onmessage = evt => {
        if (state.symbol !== symbol || state.replayActive) return;
        try {
          const msg = JSON.parse(evt.data);
          const k = msg && msg.k;
          if (!k) return;
          const bar = {
            time: Math.floor(Number(k.t) / 1000),
            open: Number(k.o),
            high: Number(k.h),
            low: Number(k.l),
            close: Number(k.c),
            volume: Number(k.v) || 0,
          };
          if (!Number.isFinite(bar.close)) return;
          if (state.bars.length && state.bars[state.bars.length - 1].time === bar.time) {
            state.bars[state.bars.length - 1] = bar;
          } else if (!state.bars.length || bar.time > state.bars[state.bars.length - 1].time) {
            state.bars.push(bar);
          }
          updateLastBarOnChart(bar);
          checkPriceAlerts(symbol, bar.close);
        } catch {}
      };
    } catch {}

    // Live AggTrade Tape (Tucsky/aggr-style Order Flow!)
    state.tapeRows = [];
    state.tapeBuyVol = 0;
    state.tapeSellVol = 0;
    renderTape();
    const tapeUrl = `wss://data-stream.binance.vision/ws/${sLow}@aggTrade`;
    try {
      const tws = new WebSocket(tapeUrl);
      state.tapeWs = tws;
      tws.onmessage = evt => {
        if (state.symbol !== symbol) return;
        try {
          const d = JSON.parse(evt.data);
          const price = Number(d.p);
          const qty = Number(d.q);
          const usd = price * qty;
          const isSell = !!d.m; // maker=buyer => taker sold
          if (!Number.isFinite(price) || !Number.isFinite(qty)) return;
          if (isSell) state.tapeSellVol += usd;
          else state.tapeBuyVol += usd;
          state.tapeRows.unshift({
            price,
            qty,
            usd,
            side: isSell ? 'SELL' : 'BUY',
            time: new Date(d.T || Date.now()).toLocaleTimeString('en-IN', { hour12: false }),
          });
          if (state.tapeRows.length > 60) state.tapeRows.length = 60;
          if (state.rightOpen && state.rightTab === 'tape') renderTape();
        } catch {}
      };
    } catch {}
  }

  // DOM References
  const dom = {};

  function showToast(msg) {
    if (!dom.toast) return;
    dom.toast.textContent = msg;
    dom.toast.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => { dom.toast.hidden = true; }, 3200);
  }

  function checkPriceAlerts(sym, price) {
    let triggered = false;
    for (const al of state.alerts) {
      if (al.triggered || al.symbol !== sym) continue;
      if ((al.cond === 'above' && price >= al.price) || (al.cond === 'below' && price <= al.price)) {
        al.triggered = true;
        triggered = true;
        showToast(`Alert triggered: ${sym} ${al.cond} ${fmtPlain(al.price)} (LTP ${fmtPlain(price)})`);
      }
    }
    if (triggered) {
      saveAlerts();
      renderAlerts();
    }
  }

  // Chart Creation & Series Rendering
  function buildMainChart() {
    if (!window.LightweightCharts || !dom.mainHost) return;
    if (state.mainChart) {
      try { state.mainChart.remove(); } catch {}
      state.mainChart = null;
    }
    const c = getThemeColors();
    const chart = window.LightweightCharts.createChart(dom.mainHost, {
      width: dom.mainHost.clientWidth || 720,
      height: dom.mainHost.clientHeight || 430,
      layout: { background: { type: 'solid', color: c.bg }, textColor: c.text, fontSize: 11.5 },
      grid: { vertLines: { color: c.grid }, horzLines: { color: c.grid } },
      crosshair: { mode: 0, vertLine: { color: c.crosshair, labelBackgroundColor: c.accent }, horzLine: { color: c.crosshair, labelBackgroundColor: c.accent } },
      rightPriceScale: { borderColor: c.border, mode: state.scaleMode, scaleMargins: { top: 0.08, bottom: 0.18 } },
      timeScale: { borderColor: c.border, timeVisible: true, secondsVisible: false, rightOffset: 8 },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
    });
    state.mainChart = chart;
    state.mainSeries = null;
    state.volSeries = null;
    state.compareSeries = null;
    state.overlaySeries = [];

    chart.timeScale().subscribeVisibleLogicalRangeChange(range => {
      if (state.drawLayer) state.drawLayer.render();
      if (!range) return;
      for (const sc of Object.values(state.subCharts)) {
        try { sc.chart.timeScale().setVisibleLogicalRange(range); } catch {}
      }
    });

    chart.subscribeCrosshairMove(param => {
      if (!param || !param.time) {
        updateLegend(state.bars[state.bars.length - 1] || null);
        return;
      }
      const bar = state.bars.find(b => b.time === param.time);
      if (bar) updateLegend(bar);
    });

    if (state.drawLayer) {
      state.drawLayer.destroy();
      state.drawLayer = null;
    }
    if (window.IWSMDrawings) {
      state.drawLayer = new window.IWSMDrawings.DrawingLayer(dom.mainHost, () => ({
        chart: state.mainChart,
        series: state.mainSeries,
        bars: activeDisplayBars(),
        symbol: state.symbol,
      }));
      state.drawLayer.setSymbol(state.symbol);
      state.drawLayer.onStateChange = st => {
        if (!dom.leftbar) return;
        for (const btn of dom.leftbar.querySelectorAll('[data-tool]')) {
          btn.classList.toggle('is-active', btn.dataset.tool === st.tool);
        }
        const mag = dom.leftbar.querySelector('[data-action="magnet"]');
        if (mag) mag.classList.toggle('is-active', st.magnet);
      };
    }
  }

  function activeDisplayBars() {
    const src = state.replayActive ? state.bars.slice(0, Math.max(10, state.replayIdx)) : state.bars;
    if (state.chartType === 'heikin' && window.IWSMIndicators) {
      return window.IWSMIndicators.heikinAshi(src);
    }
    return src;
  }

  function renderMainSeries() {
    if (!state.mainChart) buildMainChart();
    const chart = state.mainChart;
    if (!chart) return;
    const c = getThemeColors();
    const rawBars = state.replayActive ? state.bars.slice(0, Math.max(10, state.replayIdx)) : state.bars;
    const displayBars = activeDisplayBars();

    // Remove previous series safely
    if (state.mainSeries) { try { chart.removeSeries(state.mainSeries); } catch {} state.mainSeries = null; }
    if (state.volSeries) { try { chart.removeSeries(state.volSeries); } catch {} state.volSeries = null; }
    for (const s of state.overlaySeries) { try { chart.removeSeries(s); } catch {} }
    state.overlaySeries = [];

    if (!displayBars.length) return;

    // Create primary price series by selected chart type
    if (state.chartType === 'candles' || state.chartType === 'heikin') {
      state.mainSeries = chart.addCandlestickSeries({
        upColor: c.up, downColor: c.dn, borderVisible: false, wickUpColor: c.up, wickDownColor: c.dn,
      });
      state.mainSeries.setData(displayBars);
    } else if (state.chartType === 'hollow') {
      state.mainSeries = chart.addCandlestickSeries({
        upColor: 'transparent', downColor: c.dn, borderVisible: true, borderUpColor: c.up, borderDownColor: c.dn, wickUpColor: c.up, wickDownColor: c.dn,
      });
      state.mainSeries.setData(displayBars);
    } else if (state.chartType === 'bars') {
      state.mainSeries = chart.addBarSeries({ upColor: c.up, downColor: c.dn, thinBars: false });
      state.mainSeries.setData(displayBars);
    } else if (state.chartType === 'line') {
      state.mainSeries = chart.addLineSeries({ color: c.accent, lineWidth: 2 });
      state.mainSeries.setData(displayBars.map(b => ({ time: b.time, value: b.close })));
    } else if (state.chartType === 'area') {
      state.mainSeries = chart.addAreaSeries({
        lineColor: c.accent, topColor: 'rgba(59,130,246,0.34)', bottomColor: 'rgba(59,130,246,0.02)', lineWidth: 2,
      });
      state.mainSeries.setData(displayBars.map(b => ({ time: b.time, value: b.close })));
    } else if (state.chartType === 'baseline') {
      const baseVal = displayBars[0].close;
      state.mainSeries = chart.addBaselineSeries({
        baseValue: { type: 'price', price: baseVal },
        topLineColor: c.up, topFillColor1: 'rgba(16,185,129,0.28)', topFillColor2: 'rgba(16,185,129,0.02)',
        bottomLineColor: c.dn, bottomFillColor1: 'rgba(239,68,68,0.02)', bottomFillColor2: 'rgba(239,68,68,0.28)',
      });
      state.mainSeries.setData(displayBars.map(b => ({ time: b.time, value: b.close })));
    }

    // Volume overlay histogram
    if (state.indicators.includes('volume')) {
      state.volSeries = chart.addHistogramSeries({
        priceFormat: { type: 'volume' },
        priceScaleId: '',
      });
      state.volSeries.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      state.volSeries.setData(rawBars.map(b => ({
        time: b.time,
        value: b.volume || 0,
        color: b.close >= b.open ? 'rgba(16, 185, 129, 0.34)' : 'rgba(239, 68, 68, 0.34)',
      })));
    }

    // Overlay technical indicators
    if (window.IWSMIndicators) {
      for (const indId of state.indicators) {
        if (indId === 'volume') continue;
        const lines = window.IWSMIndicators.computeIndicator(indId, rawBars);
        for (const ln of lines) {
          if (!ln.data || !ln.data.length) continue;
          const s = chart.addLineSeries({
            color: ln.color || '#3b82f6',
            lineWidth: ln.width || 1.5,
            lineStyle: ln.style || 0,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          });
          s.setData(ln.data);
          state.overlaySeries.push(s);
        }
      }
    }

    // Strategy Buy/Sell markers if active
    if (state.strategyResult && state.strategyResult.ok && state.strategyResult.markers && state.mainSeries) {
      const maxT = displayBars[displayBars.length - 1].time;
      const visibleMarkers = state.strategyResult.markers.filter(m => m.time <= maxT);
      try { state.mainSeries.setMarkers(visibleMarkers); } catch {}
    }

    renderIndicatorChips();
    renderSubPanes(rawBars);
    updateLegend(rawBars[rawBars.length - 1]);
    if (state.drawLayer) setTimeout(() => state.drawLayer && state.drawLayer.render(), 40);
  }

  function updateLastBarOnChart(bar) {
    if (!state.mainSeries || !bar) return;
    try {
      if (state.chartType === 'candles' || state.chartType === 'hollow' || state.chartType === 'bars') {
        state.mainSeries.update(bar);
      } else if (state.chartType === 'heikin') {
        const ha = window.IWSMIndicators.heikinAshi(state.bars);
        state.mainSeries.update(ha[ha.length - 1]);
      } else {
        state.mainSeries.update({ time: bar.time, value: bar.close });
      }
      if (state.volSeries) {
        state.volSeries.update({
          time: bar.time,
          value: bar.volume || 0,
          color: bar.close >= bar.open ? 'rgba(16, 185, 129, 0.34)' : 'rgba(239, 68, 68, 0.34)',
        });
      }
      updateLegend(bar);
    } catch {}
  }

  function renderSubPanes(rawBars) {
    if (!dom.subpanes || !window.LightweightCharts || !window.IWSMIndicators) return;
    for (const sc of Object.values(state.subCharts)) {
      try { sc.chart.remove(); } catch {}
    }
    state.subCharts = {};
    dom.subpanes.innerHTML = '';

    const c = getThemeColors();
    for (const indId of state.subIndicators) {
      const meta = window.IWSMIndicators.CATALOG.find(i => i.id === indId);
      const wrap = document.createElement('div');
      wrap.className = 'tvc-subpane';
      wrap.innerHTML = `
        <div class="tvc-subpane-hdr">
          <span style="color:${esc(meta ? meta.color : c.accent)}">●</span>
          <span>${esc(meta ? meta.name : indId.toUpperCase())}</span>
          <button type="button" data-rm-sub="${esc(indId)}" aria-label="Remove ${esc(meta ? meta.name : indId)}">×</button>
        </div>
        <div class="tvc-subpane-canvas"></div>
      `;
      dom.subpanes.appendChild(wrap);
      const canvasEl = wrap.querySelector('.tvc-subpane-canvas');
      const subChart = window.LightweightCharts.createChart(canvasEl, {
        width: dom.mainHost.clientWidth || 720,
        height: 126,
        layout: { background: { type: 'solid', color: c.bg }, textColor: c.text, fontSize: 10.5 },
        grid: { vertLines: { color: c.grid }, horzLines: { color: c.grid } },
        rightPriceScale: { borderColor: c.border },
        timeScale: { borderColor: c.border, visible: false, rightOffset: 8 },
        handleScroll: false,
        handleScale: false,
      });

      const lines = window.IWSMIndicators.computeIndicator(indId, rawBars);
      for (const ln of lines) {
        if (!ln.data || !ln.data.length) continue;
        let s;
        if (ln.type === 'histogram') {
          s = subChart.addHistogramSeries({ priceLineVisible: false });
        } else {
          s = subChart.addLineSeries({ color: ln.color || c.accent, lineWidth: ln.width || 1.6, priceLineVisible: false });
        }
        s.setData(ln.data);
        if (Array.isArray(ln.guides)) {
          for (const g of ln.guides) {
            s.createPriceLine({ price: g, color: 'rgba(148,163,184,0.45)', lineWidth: 1, lineStyle: 2, axisLabelVisible: false });
          }
        }
      }
      try {
        const rng = state.mainChart && state.mainChart.timeScale().getVisibleLogicalRange();
        if (rng) subChart.timeScale().setVisibleLogicalRange(rng);
      } catch {}
      state.subCharts[indId] = { chart: subChart, el: canvasEl };
    }
  }

  function renderIndicatorChips() {
    if (!dom.indChips || !window.IWSMIndicators) return;
    const html = state.indicators.map(id => {
      const m = window.IWSMIndicators.CATALOG.find(x => x.id === id);
      const lbl = m ? m.name : id.toUpperCase();
      const col = m ? m.color : '#3b82f6';
      return `<span class="tvc-ind-chip"><span style="color:${esc(col)}">●</span>${esc(lbl)}<button type="button" data-rm-ind="${esc(id)}" aria-label="Remove ${esc(lbl)}">×</button></span>`;
    }).join('');
    dom.indChips.innerHTML = html;
  }

  function updateLegend(bar) {
    if (!dom.legendSym || !dom.legendOhlc) return;
    const info = state.symbolInfo;
    const tfMeta = TIMEFRAMES.find(t => t.id === state.tf);
    const tfLbl = tfMeta ? tfMeta.label : state.tf;
    dom.legendSym.textContent = `${info.exchange}:${info.symbol} · ${tfLbl}`;
    if (!bar) {
      dom.legendPrice.textContent = '—';
      dom.legendOhlc.innerHTML = '';
      return;
    }
    const prev = state.bars.length >= 2 ? state.bars[0].open : bar.open;
    const isUp = bar.close >= bar.open;
    const chg = bar.close - bar.open;
    const pct = bar.open ? (chg / bar.open) * 100 : 0;
    dom.legendPrice.textContent = fmtNum(bar.close, info.currency);
    dom.legendPrice.className = 'tvc-legend-price ' + (isUp ? 'tvc-up' : 'tvc-dn');
    dom.legendOhlc.innerHTML = `
      <span>O <b>${fmtPlain(bar.open)}</b></span>
      <span>H <b>${fmtPlain(bar.high)}</b></span>
      <span>L <b>${fmtPlain(bar.low)}</b></span>
      <span>C <b class="${isUp ? 'tvc-up' : 'tvc-dn'}">${fmtPlain(bar.close)}</b></span>
      <span class="${isUp ? 'tvc-up' : 'tvc-dn'}">(${chg >= 0 ? '+' : ''}${pct.toFixed(2)}%)</span>
      ${bar.volume ? `<span>Vol <b>${Math.round(bar.volume).toLocaleString('en-IN')}</b></span>` : ''}
    `;
  }

  function updateFeedBadge() {
    if (!dom.feedPill) return;
    dom.feedPill.className = 'tvc-feed-pill ' + (
      state.feedMode === 'live-ws' || state.feedMode === 'live-1s' ? 'is-live' : 'is-snapshot'
    );
    dom.feedPill.innerHTML = `<span class="tvc-dot"></span><span>${esc(state.feedLabel)}</span>`;
  }

  // Compare Overlay
  async function applyCompareSymbol(sym) {
    if (state.compareSeries && state.mainChart) {
      try { state.mainChart.removeSeries(state.compareSeries); } catch {}
      state.compareSeries = null;
    }
    state.compareSymbol = sym;
    if (!sym || !state.mainChart || !state.bars.length) {
      dom.compareBtn && (dom.compareBtn.textContent = '⇄ Compare');
      return;
    }
    const res = await loadCandlesFor(sym, state.tf, inferMarket(sym));
    if (!res || !res.bars.length) {
      showToast(`No compare bars available for ${sym}`);
      state.compareSymbol = null;
      return;
    }
    const baseMain = state.bars[0].close;
    const baseCmp = res.bars[0].close;
    if (!baseMain || !baseCmp) return;
    // Scale compare series onto primary baseline so price movement compares cleanly
    const ratio = baseMain / baseCmp;
    state.compareSeries = state.mainChart.addLineSeries({
      color: '#f59e0b',
      lineWidth: 1.8,
      title: sym,
      priceLineVisible: false,
    });
    state.compareSeries.setData(res.bars.map(b => ({ time: b.time, value: +(b.close * ratio).toFixed(4) })));
    if (dom.compareBtn) dom.compareBtn.textContent = `⇄ vs ${sym} ×`;
    showToast(`Comparing ${state.symbol} with ${sym}`);
  }

  // Split 2-Chart Layout
  async function renderSplitPane() {
    if (!dom.splitGrid || !dom.splitPane) return;
    dom.splitGrid.classList.toggle('is-split', state.splitMode);
    dom.splitPane.hidden = !state.splitMode;
    if (!state.splitMode) {
      if (state.splitChart) { try { state.splitChart.remove(); } catch {} state.splitChart = null; }
      resizeCharts();
      return;
    }
    resizeCharts();
    const info = inferMarket(state.splitSymbol);
    const res = await loadCandlesFor(state.splitSymbol, state.tf, info);
    if (dom.splitLegend) {
      dom.splitLegend.innerHTML = `<span class="tvc-legend-sym">${esc(info.exchange)}:${esc(info.symbol)} · ${esc(state.tf.toUpperCase())}</span> <button type="button" class="tvc-btn is-outline" style="height:22px;padding:0 6px;pointer-events:auto;" data-action="pick-split">Change ▾</button>`;
    }
    if (!res || !res.bars.length) return;
    state.splitBars = res.bars;
    if (state.splitChart) { try { state.splitChart.remove(); } catch {} }
    const c = getThemeColors();
    state.splitChart = window.LightweightCharts.createChart(dom.splitHost, {
      width: dom.splitHost.clientWidth || 380,
      height: dom.splitHost.clientHeight || 430,
      layout: { background: { type: 'solid', color: c.bg }, textColor: c.text, fontSize: 11 },
      grid: { vertLines: { color: c.grid }, horzLines: { color: c.grid } },
      rightPriceScale: { borderColor: c.border },
      timeScale: { borderColor: c.border, timeVisible: true },
    });
    state.splitSeries = state.splitChart.addCandlestickSeries({
      upColor: c.up, downColor: c.dn, borderVisible: false, wickUpColor: c.up, wickDownColor: c.dn,
    });
    state.splitSeries.setData(res.bars);
    state.splitChart.timeScale().fitContent();
  }

  // Load Active Symbol
  let loadSeq = 0;
  let activeLoadKey = '';
  let lastLoadedKey = '';
  async function selectSymbol(rawSym, marketHint, force = false) {
    const info = marketHint ? { ...inferMarket(rawSym), market: marketHint } : inferMarket(rawSym);
    const reqKey = `${info.symbol}|${info.market}|${state.tf}`;
    if (!force && activeLoadKey === reqKey) return;
    activeLoadKey = reqKey;
    const mySeq = ++loadSeq;
    state.symbol = info.symbol;
    state.symbolInfo = info;
    state.strategyResult = null;
    stopReplay(true);
    savePrefs();

    const alertSymEl = document.getElementById('tvc-alert-sym');
    if (alertSymEl) alertSymEl.textContent = info.symbol;

    if (dom.symBtn) {
      dom.symBtn.innerHTML = `<span>${esc(info.symbol)}</span><span class="tvc-sym-mkt">${esc(info.exchange)}</span>`;
    }
    state.feedMode = 'loading';
    state.feedLabel = 'Loading ' + info.symbol + '...';
    updateFeedBadge();
    renderWatchlist();

    closeWebSockets();
    state.tapeRows = [];
    state.tapeBuyVol = 0;
    state.tapeSellVol = 0;
    renderTape();
    const res = await loadCandlesFor(info.symbol, state.tf, info);
    if (mySeq !== loadSeq) return;
    activeLoadKey = '';

    if (!res || !res.bars.length) {
      state.bars = [];
      state.feedMode = 'error';
      state.feedLabel = 'Feed unavailable';
      updateFeedBadge();
      renderMainSeries();
      updateLegend(null);
      showToast(`Could not load candles for ${info.symbol}`);
      return;
    }

    lastLoadedKey = reqKey;
    state.bars = res.bars;
    state.feedMode = res.mode;
    const isCoinbase = String(res.source || '').toLowerCase().includes('coinbase');
    state.feedLabel = res.mode === 'live-ws'
      ? 'LIVE WS · BINANCE'
      : isCoinbase
        ? 'LIVE REST · COINBASE'
        : res.mode === 'live-1s'
          ? 'LIVE 1S · ' + (info.exchange || 'EXCHANGE')
          : res.mode === 'closed'
            ? 'MARKET CLOSED · ' + (info.exchange || 'EXCHANGE')
            : res.fallbackTf
              ? `VERIFIED SNAPSHOT (${res.fallbackTf})`
              : 'VERIFIED SNAPSHOT';
    updateFeedBadge();
    if (res.fallbackTf) {
      showToast(`Static snapshot shows ${res.fallbackTf} bars for ${info.symbol} (${state.tf} requires live backend).`);
    }

    renderMainSeries();
    if (state.mainChart) state.mainChart.timeScale().fitContent();
    if (state.drawLayer) state.drawLayer.setSymbol(info.symbol);
    if (state.compareSymbol) applyCompareSymbol(state.compareSymbol);
    if (state.strategyOpen) executeStrategy(true);
    checkPriceAlerts(info.symbol, state.bars[state.bars.length - 1].close);

    if (info.market === 'crypto') {
      connectBinanceStreams(info.symbol, state.tf);
    }
  }

  async function selectTimeframe(tf) {
    if (!TIMEFRAMES.some(t => t.id === tf)) return;
    state.tf = tf;
    savePrefs();
    for (const btn of dom.tfGroup.querySelectorAll('[data-tf]')) {
      btn.classList.toggle('is-active', btn.dataset.tf === tf);
    }
    await selectSymbol(state.symbol, state.symbolInfo.market);
    if (state.splitMode) renderSplitPane();
  }

  // Watchlist & Quotes
  async function refreshQuotes() {
    // 1. Live Binance 24h ticker directly in browser for crypto watchlist (works even on GitHub Pages!)
    const cryptoSyms = state.catalog.filter(c => c.market === 'crypto').slice(0, 10).map(c => c.symbol);
    try {
      const r = await fetch('https://data-api.binance.vision/api/v3/ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(cryptoSyms)));
      if (r.ok) {
        const arr = await r.json();
        if (Array.isArray(arr)) {
          for (const d of arr) {
            state.quotes[d.symbol] = {
              symbol: d.symbol,
              price: Number(d.lastPrice),
              change: Number(d.priceChange),
              changePct: Number(d.priceChangePercent),
              currency: 'USDT',
            };
          }
        }
      }
    } catch {}

    // 2. India / Forex / Commodities / Global via live backend if connected, else snapshot
    if (canUseLiveBackend()) {
      const activeList = state.catalog.filter(c => c.market === state.wlCat && c.market !== 'crypto').slice(0, 14);
      const coreMulti = ['NIFTY', 'BANKNIFTY', 'RELIANCE', 'TCS', 'HDFCBANK', 'EURUSD', 'GBPUSD', 'USDINR', 'USDJPY', 'XAUUSD', 'XAGUSD', 'CRUDEOIL', 'AAPL', 'NVDA', 'TSLA', 'SPX'];
      const merged = Array.from(new Set([...activeList.map(c => c.symbol), ...coreMulti])).slice(0, 28).join(',');
      try {
        const r = await fetch(apiUrl('/api/charts/quotes?symbols=' + encodeURIComponent(merged)), { cache: 'no-store' });
        if (r.ok) {
          const d = await r.json();
          for (const q of (d.quotes || [])) {
            if (q && q.symbol && q.price !== null) state.quotes[q.symbol] = q;
          }
        }
      } catch {}
    } else {
      await loadSnapshotFile();
    }
    renderWatchlist();
  }

  function renderWatchlist() {
    if (!dom.wlList) return;
    const list = state.catalog.filter(c => c.market === state.wlCat);
    dom.wlList.innerHTML = list.map(item => {
      const q = state.quotes[item.symbol];
      const price = q && q.price != null ? fmtPlain(q.price) : '—';
      const pct = q && q.changePct != null ? Number(q.changePct) : null;
      const pctTxt = pct !== null && Number.isFinite(pct) ? `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%` : '—';
      const cls = pct === null ? '' : (pct >= 0 ? 'tvc-up' : 'tvc-dn');
      return `
        <div class="tvc-wl-row ${item.symbol === state.symbol ? 'is-active' : ''}" data-wl-sym="${esc(item.symbol)}" data-wl-mkt="${esc(item.market)}" role="button" tabindex="0">
          <div>
            <div class="tvc-wl-sym">${esc(item.symbol)} <span class="tvc-badge">${esc(item.exchange)}</span></div>
            <div class="tvc-wl-name">${esc(item.name)}</div>
          </div>
          <div>
            <div class="tvc-wl-price">${esc(price)}</div>
            <div class="tvc-wl-chg ${cls}">${esc(pctTxt)}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderTape() {
    if (!dom.tapeList || !dom.tapeSummary) return;
    if (state.symbolInfo.market !== 'crypto') {
      dom.tapeSummary.innerHTML = `<strong>Live Order Flow Tape</strong><div style="color:var(--tv-muted);margin-top:4px;">Real-time tick-by-tick exchange tape streams 24/7 on Crypto pairs (inspired by <code>Tucsky/aggr</code>). <button type="button" class="tvc-btn is-outline" style="height:24px;margin-top:6px;" data-jump-btc="1">Watch BTCUSDT Live Tape</button></div>`;
      dom.tapeList.innerHTML = '';
      return;
    }
    const tot = state.tapeBuyVol + state.tapeSellVol;
    const buyPct = tot > 0 ? Math.round((state.tapeBuyVol / tot) * 100) : 50;
    dom.tapeSummary.innerHTML = `
      <div style="display:flex;justify-content:space-between;">
        <span class="tvc-up">Buy ${buyPct}%</span>
        <span>${esc(state.symbol)} Tape</span>
        <span class="tvc-dn">Sell ${100 - buyPct}%</span>
      </div>
      <div class="tvc-cvd-bar"><div class="tvc-cvd-fill" style="width:${buyPct}%"></div></div>
    `;
    dom.tapeList.innerHTML = state.tapeRows.map(r => `
      <div class="tvc-tape-row ${r.usd >= 25000 ? 'is-whale' : ''}">
        <span class="${r.side === 'BUY' ? 'tvc-up' : 'tvc-dn'}">${fmtPlain(r.price)}</span>
        <span>${r.qty.toFixed(4)}</span>
        <span style="color:var(--tv-muted)">${r.time}</span>
      </div>
    `).join('');
  }

  function renderAlerts() {
    if (!dom.alertsList) return;
    if (!state.alerts.length) {
      dom.alertsList.innerHTML = '<div style="padding:12px;font-size:0.76rem;color:var(--tv-muted);">No price alerts set. Add one above to get notified when LTP crosses your level.</div>';
      return;
    }
    dom.alertsList.innerHTML = state.alerts.map((al, idx) => `
      <div class="tvc-wl-row" style="cursor:default;">
        <div>
          <div class="tvc-wl-sym">${esc(al.symbol)} <span class="tvc-badge">${al.cond === 'above' ? '≥' : '≤'} ${fmtPlain(al.price)}</span></div>
          <div class="tvc-wl-name">${al.triggered ? 'Triggered' : 'Active'}</div>
        </div>
        <button type="button" class="tvc-btn" data-del-alert="${idx}" aria-label="Delete alert">×</button>
      </div>
    `).join('');
  }

  // Strategy Tester
  function executeStrategy(silent) {
    if (!window.IWSMIndicators || !dom.codeArea) return;
    const code = dom.codeArea.value;
    const evalBars = state.replayActive ? state.bars.slice(0, Math.max(10, state.replayIdx)) : state.bars;
    const res = window.IWSMIndicators.runStrategy(code, evalBars, 100000);
    state.strategyResult = res;
    if (!res.ok) {
      if (dom.stratKpis) dom.stratKpis.innerHTML = `<div class="tvc-kpi" style="grid-column:1/-1;color:var(--tv-dn);">${esc(res.error)}</div>`;
      if (dom.stratTrades) dom.stratTrades.innerHTML = '';
      return;
    }
    const s = res.summary;
    const pnlCls = s.netPnl >= 0 ? 'tvc-up' : 'tvc-dn';
    const cur = state.symbolInfo?.currency || 'INR';
    const curSym = cur === 'INR' ? '₹' : (cur === 'USD' || cur === 'USDT' || cur === 'USDC' ? '$' : cur + ' ');
    const capLabel = cur === 'INR' ? '₹1L Cap' : `${curSym}100K Cap`;
    const loc = cur === 'INR' ? 'en-IN' : 'en-US';
    dom.stratKpis.innerHTML = `
      <div class="tvc-kpi"><span>Net P&amp;L (${esc(capLabel)})</span><strong class="${pnlCls}">${s.netPnl >= 0 ? '+' : '-'}${esc(curSym)}${Math.round(Math.abs(s.netPnl)).toLocaleString(loc)} (${s.netPct >= 0 ? '+' : ''}${s.netPct}%)</strong></div>
      <div class="tvc-kpi"><span>Win Rate</span><strong>${s.winRate}% (${s.wins}W / ${s.losses}L)</strong></div>
      <div class="tvc-kpi"><span>Profit Factor</span><strong>${s.profitFactor}</strong></div>
      <div class="tvc-kpi"><span>Max Drawdown</span><strong class="tvc-dn">-${s.maxDrawdownPct}%</strong></div>
      <div class="tvc-kpi"><span>Total Trades</span><strong>${s.totalTrades}</strong></div>
      <div class="tvc-kpi"><span>Final Equity</span><strong>${esc(curSym)}${Math.round(s.finalEquity).toLocaleString(loc)}</strong></div>
    `;
    dom.stratTrades.innerHTML = res.trades.slice().reverse().slice(0, 40).map((t, idx) => `
      <tr>
        <td>${res.trades.length - idx}</td>
        <td>${esc(t.side)}</td>
        <td>${esc(fmtTimeShort(t.entryTime))}</td>
        <td>${fmtPlain(t.entryPrice)}</td>
        <td>${fmtPlain(t.exitPrice)}</td>
        <td class="${t.returnPct >= 0 ? 'tvc-up' : 'tvc-dn'}">${t.returnPct >= 0 ? '+' : ''}${t.returnPct.toFixed(2)}%</td>
      </tr>
    `).join('') || '<tr><td colspan="6" style="color:var(--tv-muted);">No signals triggered on the current timeframe bars.</td></tr>';

    if (state.mainSeries) {
      try { state.mainSeries.setMarkers(res.markers); } catch {}
    }
    if (!silent) showToast(`Strategy executed: ${s.totalTrades} trades (${s.netPct >= 0 ? '+' : ''}${s.netPct}%)`);
  }

  // Bar Replay Controls
  function startReplay() {
    if (state.bars.length < 30) return showToast('Need at least 30 bars for Bar Replay.');
    state.replayActive = true;
    state.replayIdx = Math.max(20, Math.floor(state.bars.length * 0.55));
    state.replayPlaying = false;
    if (dom.replayBar) dom.replayBar.hidden = false;
    updateReplayStatus();
    renderMainSeries();
  }

  function stopReplay(silent) {
    clearInterval(state.replayTimer);
    state.replayTimer = null;
    state.replayPlaying = false;
    const wasActive = state.replayActive;
    state.replayActive = false;
    if (dom.replayBar) dom.replayBar.hidden = true;
    if (wasActive && !silent) renderMainSeries();
  }

  function stepReplay(delta) {
    if (!state.replayActive) return;
    state.replayIdx = Math.max(15, Math.min(state.bars.length, state.replayIdx + delta));
    updateReplayStatus();
    renderMainSeries();
    if (state.replayIdx >= state.bars.length) toggleReplayPlay(false);
  }

  function toggleReplayPlay(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !state.replayPlaying;
    state.replayPlaying = next;
    clearInterval(state.replayTimer);
    if (dom.replayPlayBtn) dom.replayPlayBtn.textContent = next ? '⏸ Pause' : '▶ Play';
    if (next) {
      state.replayTimer = setInterval(() => stepReplay(1), state.replaySpeedMs);
    }
  }

  function updateReplayStatus() {
    if (!dom.replayStatus) return;
    const b = state.bars[Math.max(0, state.replayIdx - 1)];
    dom.replayStatus.textContent = `Bar ${state.replayIdx} / ${state.bars.length}` + (b ? ` · ${fmtTimeShort(b.time)}` : '');
  }

  // Modals (Symbol Search & Indicators Picker)
  let modalCat = 'all';
  function openSymbolModal(mode) {
    state.modalMode = mode || 'symbol';
    modalCat = 'all';
    for (const b of dom.modalCats.querySelectorAll('[data-mcat]')) {
      b.classList.toggle('is-active', b.dataset.mcat === 'all');
    }
    dom.modalTitle.textContent = mode === 'compare'
      ? 'Compare Against Symbol'
      : (mode === 'split' ? 'Select Second Chart Symbol' : 'Search Markets (India NSE/BSE, Crypto, Forex, Metals, Global)');
    dom.modalCats.hidden = false;
    dom.modalInput.placeholder = 'Search NIFTY, RELIANCE, BTCUSDT, EURUSD, XAUUSD, AAPL or any NSE/BSE ticker...';
    dom.modalInput.value = '';
    dom.modalBackdrop.hidden = false;
    renderSymbolModalList('', 'all');
    setTimeout(() => dom.modalInput.focus(), 30);
  }

  function openIndicatorsModal() {
    state.modalMode = 'indicators';
    dom.modalTitle.textContent = 'Technical Indicators & Oscillators (28 Built-In)';
    dom.modalCats.hidden = true;
    dom.modalInput.placeholder = 'Filter EMA, VWAP, SuperTrend, Bollinger, Ichimoku, RSI, MACD, ADX, ATR...';
    dom.modalInput.value = '';
    dom.modalBackdrop.hidden = false;
    renderIndicatorModalList('');
    setTimeout(() => dom.modalInput.focus(), 30);
  }

  function renderSymbolModalList(query, cat) {
    const q = String(query || '').trim().toUpperCase();
    let list = state.catalog.filter(item => {
      if (cat && cat !== 'all' && item.market !== cat) return false;
      if (!q) return true;
      return `${item.symbol} ${item.name} ${item.exchange} ${item.market}`.toUpperCase().includes(q);
    });
    if (q && !list.some(x => x.symbol === q) && /^[A-Z0-9^.=_\-&]{1,24}$/.test(q)) {
      list = [inferMarket(q), ...list];
    }
    dom.modalList.innerHTML = list.slice(0, 60).map(item => `
      <button type="button" class="tvc-modal-item" data-pick-sym="${esc(item.symbol)}" data-pick-mkt="${esc(item.market)}">
        <div>
          <strong>${esc(item.symbol)}</strong>
          <span style="color:var(--tv-muted);margin-left:8px;font-size:0.8rem;">${esc(item.name)}</span>
        </div>
        <span class="tvc-badge">${esc(item.exchange)} · ${esc(item.market.toUpperCase())}</span>
      </button>
    `).join('') || '<div style="padding:18px;color:var(--tv-muted);">No matching ticker found.</div>';
  }

  function renderIndicatorModalList(query) {
    if (!window.IWSMIndicators) return;
    const q = String(query || '').trim().toLowerCase();
    const list = window.IWSMIndicators.CATALOG.filter(ind =>
      !q || ind.name.toLowerCase().includes(q) || ind.group.toLowerCase().includes(q) || ind.desc.toLowerCase().includes(q)
    );
    dom.modalList.innerHTML = list.map(ind => {
      const active = ind.pane === 'sub' ? state.subIndicators.includes(ind.id) : state.indicators.includes(ind.id);
      return `
        <button type="button" class="tvc-modal-item ${active ? 'is-selected' : ''}" data-toggle-ind="${esc(ind.id)}" data-ind-pane="${esc(ind.pane)}">
          <div>
            <span style="color:${esc(ind.color)};margin-right:6px;">●</span>
            <strong>${esc(ind.name)}</strong>
            <div style="color:var(--tv-muted);font-size:0.74rem;margin-top:2px;">${esc(ind.desc)}</div>
          </div>
          <span class="tvc-badge">${active ? '✓ Active' : esc(ind.group)}</span>
        </button>
      `;
    }).join('');
  }

  function resizeCharts() {
    if (state.mainChart && dom.mainHost) {
      const w = dom.mainHost.clientWidth || 680;
      const h = dom.mainHost.clientHeight || 430;
      state.mainChart.applyOptions({ width: w, height: h });
      for (const sc of Object.values(state.subCharts)) {
        try { sc.chart.applyOptions({ width: w, height: 126 }); } catch {}
      }
      if (state.drawLayer) state.drawLayer.render();
    }
    if (state.splitChart && dom.splitHost && state.splitMode) {
      state.splitChart.applyOptions({ width: dom.splitHost.clientWidth || 340, height: dom.splitHost.clientHeight || 430 });
    }
  }

  function applyChartTheme() {
    const c = getThemeColors();
    const opts = {
      layout: { background: { type: 'solid', color: c.bg }, textColor: c.text },
      grid: { vertLines: { color: c.grid }, horzLines: { color: c.grid } },
      rightPriceScale: { borderColor: c.border },
      timeScale: { borderColor: c.border },
    };
    if (state.mainChart) state.mainChart.applyOptions(opts);
    if (state.splitChart) state.splitChart.applyOptions(opts);
    for (const sc of Object.values(state.subCharts)) {
      try { sc.chart.applyOptions(opts); } catch {}
    }
  }

  // Build Shell UI
  function mount() {
    const root = document.getElementById(HOST_ID);
    if (!root || state.mounted) return;
    state.mounted = true;
    loadPrefs();

    // Check URL hash `#charts/SYMBOL`
    const mHash = location.hash.match(/^#charts\/([A-Za-z0-9^.=_\-&]+)/i);
    if (mHash) {
      state.symbol = mHash[1].toUpperCase();
      state.symbolInfo = inferMarket(state.symbol);
    }

    const toolsHtml = (window.IWSMDrawings ? window.IWSMDrawings.TOOLS : []).map(t =>
      `<button type="button" class="tvc-tool-btn ${t.id === 'cursor' ? 'is-active' : ''}" data-tool="${esc(t.id)}" title="${esc(t.label)}" aria-label="${esc(t.label)}">${esc(t.short)}</button>`
    ).join('');

    const presetOpts = window.IWSMIndicators
      ? Object.entries(window.IWSMIndicators.STRATEGY_PRESETS).map(([k, v]) => `<option value="${esc(k)}">${esc(v.name)}</option>`).join('')
      : '';

    root.innerHTML = `
      <div class="tvc-shell" id="tvc-shell">
        <div class="tvc-topbar">
          <button type="button" class="tvc-sym-btn" id="tvc-sym-btn" title="Change Symbol (Shortcut: /)">
            <span>${esc(state.symbol)}</span>
            <span class="tvc-sym-mkt">${esc(state.symbolInfo.exchange)}</span>
          </button>
          <span class="tvc-sep" aria-hidden="true"></span>
          <div class="tvc-tf-group" id="tvc-tf-group" role="group" aria-label="Timeframes">
            ${TIMEFRAMES.map(t => `<button type="button" class="tvc-btn ${t.id === state.tf ? 'is-active' : ''}" data-tf="${esc(t.id)}">${esc(t.label)}</button>`).join('')}
          </div>
          <span class="tvc-sep" aria-hidden="true"></span>
          <select class="tvc-select" id="tvc-chart-type" aria-label="Chart type">
            ${CHART_TYPES.map(ct => `<option value="${esc(ct.id)}" ${ct.id === state.chartType ? 'selected' : ''}>${esc(ct.label)}</option>`).join('')}
          </select>
          <button type="button" class="tvc-btn is-outline" id="tvc-ind-btn">ƒx Indicators</button>
          <button type="button" class="tvc-btn is-outline" id="tvc-compare-btn">⇄ Compare</button>
          <button type="button" class="tvc-btn is-outline" id="tvc-replay-btn">⏪ Replay</button>
          <button type="button" class="tvc-btn is-outline" id="tvc-split-btn">◫ Split</button>
          <button type="button" class="tvc-btn is-outline" id="tvc-scale-btn" title="Cycle Price Scale: Auto / Log / %">Auto</button>
          <button type="button" class="tvc-btn is-outline" id="tvc-shot-btn" title="Download PNG Screenshot">📷</button>
          <button type="button" class="tvc-btn is-outline" id="tvc-fs-btn" title="Fullscreen">⛶</button>
          <button type="button" class="tvc-btn is-outline" id="tvc-right-btn" title="Toggle Watchlist">☰</button>
          <span class="tvc-feed-pill" id="tvc-feed-pill"><span class="tvc-dot"></span><span>Loading...</span></span>
        </div>

        <div class="tvc-replay-bar" id="tvc-replay-bar" hidden>
          <span>⏪ Bar Replay Mode</span>
          <button type="button" class="tvc-btn is-outline" id="tvc-rp-play">▶ Play</button>
          <button type="button" class="tvc-btn is-outline" id="tvc-rp-step">+1 Bar</button>
          <button type="button" class="tvc-btn is-outline" id="tvc-rp-step5">+5 Bars</button>
          <span id="tvc-rp-status"></span>
          <button type="button" class="tvc-btn is-outline" id="tvc-rp-exit" style="margin-left:auto;">Exit Replay</button>
        </div>

        <div class="tvc-body" id="tvc-body">
          <aside class="tvc-leftbar" id="tvc-leftbar" aria-label="Drawing tools">
            ${toolsHtml}
            <div class="tvc-tool-divider"></div>
            <button type="button" class="tvc-tool-btn" data-action="magnet" title="Magnet Snap to OHLC" aria-label="Magnet Snap">🧲</button>
            <button type="button" class="tvc-tool-btn" data-action="undo" title="Undo Drawing" aria-label="Undo Drawing">↩</button>
            <button type="button" class="tvc-tool-btn" data-action="clear" title="Clear All Drawings" aria-label="Clear Drawings">🗑</button>
          </aside>

          <div class="tvc-center">
            <div class="tvc-split-grid" id="tvc-split-grid">
              <div class="tvc-chart-pane">
                <div class="tvc-legend">
                  <div class="tvc-legend-row">
                    <span class="tvc-legend-sym" id="tvc-legend-sym">${esc(state.symbolInfo.exchange)}:${esc(state.symbol)}</span>
                    <span class="tvc-legend-price" id="tvc-legend-price">—</span>
                    <span class="tvc-legend-ohlc" id="tvc-legend-ohlc"></span>
                  </div>
                  <div class="tvc-ind-chips" id="tvc-ind-chips"></div>
                </div>
                <div class="tvc-main-host" id="tvc-main-host"></div>
              </div>
              <div class="tvc-chart-pane" id="tvc-split-pane" hidden>
                <div class="tvc-legend">
                  <div class="tvc-legend-row" id="tvc-split-legend"></div>
                </div>
                <div class="tvc-main-host" id="tvc-split-host"></div>
              </div>
            </div>
            <div class="tvc-subpanes" id="tvc-subpanes"></div>
            <div class="tvc-toast" id="tvc-toast" hidden></div>
          </div>

          <aside class="tvc-rightbar" aria-label="Watchlist, Order Flow and Alerts">
            <div class="tvc-rtabs">
              <button type="button" class="tvc-rtab is-active" data-rtab="watchlist">Watchlist</button>
              <button type="button" class="tvc-rtab" data-rtab="tape">Order Flow</button>
              <button type="button" class="tvc-rtab" data-rtab="alerts">Alerts</button>
            </div>

            <div class="tvc-rpane" id="tvc-rp-watchlist">
              <div class="tvc-wl-cats" id="tvc-wl-cats">
                <button type="button" class="tvc-wl-cat is-active" data-wlcat="india">India NSE/BSE</button>
                <button type="button" class="tvc-wl-cat" data-wlcat="crypto">Crypto Live</button>
                <button type="button" class="tvc-wl-cat" data-wlcat="forex">Forex</button>
                <button type="button" class="tvc-wl-cat" data-wlcat="commodities">Metals</button>
                <button type="button" class="tvc-wl-cat" data-wlcat="global">Global</button>
              </div>
              <div class="tvc-wl-list" id="tvc-wl-list"></div>
            </div>

            <div class="tvc-rpane" id="tvc-rp-tape" hidden>
              <div class="tvc-tape-summary" id="tvc-tape-summary"></div>
              <div class="tvc-tape-list" id="tvc-tape-list"></div>
            </div>

            <div class="tvc-rpane" id="tvc-rp-alerts" hidden>
              <form id="tvc-alert-form" style="padding:10px;border-bottom:1px solid var(--tv-border);display:flex;flex-direction:column;gap:6px;">
                <div style="font-size:0.74rem;font-weight:700;">New Alert for <span id="tvc-alert-sym">${esc(state.symbol)}</span></div>
                <div style="display:flex;gap:6px;">
                  <select class="tvc-select" id="tvc-alert-cond" style="flex:1;"><option value="above">Crosses Above ≥</option><option value="below">Crosses Below ≤</option></select>
                  <input class="tvc-input" id="tvc-alert-price" type="number" step="any" placeholder="Price" style="flex:1;padding:4px 8px;" required>
                </div>
                <button type="submit" class="tvc-btn is-active" style="width:100%;">+ Add Price Alert</button>
              </form>
              <div class="tvc-wl-list" id="tvc-alerts-list"></div>
            </div>
          </aside>
        </div>

        <div class="tvc-bottom">
          <div class="tvc-bottom-hdr">
            <button type="button" class="tvc-btn is-outline" id="tvc-strat-toggle">Pine / JS Strategy Editor &amp; Backtester ▾</button>
            <select class="tvc-select" id="tvc-strat-preset" aria-label="Strategy preset">${presetOpts}</select>
            <button type="button" class="tvc-btn is-active" id="tvc-strat-run">▶ Run Strategy on Chart</button>
            <button type="button" class="tvc-btn is-outline" id="tvc-strat-clear">Clear Signals</button>
            <span style="margin-left:auto;font-size:0.72rem;color:var(--tv-muted);">Powered by TradingView Lightweight Charts · Multi-Market Real Data</span>
          </div>
          <div class="tvc-bottom-body" id="tvc-strat-body" hidden>
            <div>
              <textarea class="tvc-code" id="tvc-strat-code" spellcheck="false" aria-label="Strategy script editor"></textarea>
            </div>
            <div>
              <div class="tvc-kpi-grid" id="tvc-strat-kpis"></div>
              <div class="tvc-trades-wrap">
                <table class="tvc-trades-table">
                  <thead><tr><th>#</th><th>Side</th><th>Entry Time</th><th>Entry</th><th>Exit</th><th>Return</th></tr></thead>
                  <tbody id="tvc-strat-trades"></tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="tvc-modal-backdrop" id="tvc-modal-backdrop" hidden>
        <div class="tvc-modal" role="dialog" aria-modal="true" aria-labelledby="tvc-modal-title">
          <div class="tvc-modal-hdr">
            <h3 id="tvc-modal-title">Symbol Search</h3>
            <button type="button" class="tvc-btn is-outline" id="tvc-modal-close">✕</button>
          </div>
          <div class="tvc-modal-search">
            <input type="search" class="tvc-input" id="tvc-modal-input" autocomplete="off">
            <div class="tvc-wl-cats" id="tvc-modal-cats" style="padding:0;border:none;">
              <button type="button" class="tvc-wl-cat is-active" data-mcat="all">All</button>
              <button type="button" class="tvc-wl-cat" data-mcat="india">India NSE/BSE</button>
              <button type="button" class="tvc-wl-cat" data-mcat="crypto">Crypto (Live 24/7)</button>
              <button type="button" class="tvc-wl-cat" data-mcat="forex">Forex</button>
              <button type="button" class="tvc-wl-cat" data-mcat="commodities">Commodities</button>
              <button type="button" class="tvc-wl-cat" data-mcat="global">Global</button>
            </div>
          </div>
          <div class="tvc-modal-list" id="tvc-modal-list"></div>
        </div>
      </div>
    `;

    // Bind DOM handles
    const $ = id => document.getElementById(id);
    dom.shell = $('tvc-shell');
    dom.symBtn = $('tvc-sym-btn');
    dom.tfGroup = $('tvc-tf-group');
    dom.chartType = $('tvc-chart-type');
    dom.indBtn = $('tvc-ind-btn');
    dom.compareBtn = $('tvc-compare-btn');
    dom.replayBtn = $('tvc-replay-btn');
    dom.splitBtn = $('tvc-split-btn');
    dom.scaleBtn = $('tvc-scale-btn');
    dom.shotBtn = $('tvc-shot-btn');
    dom.fsBtn = $('tvc-fs-btn');
    dom.rightBtn = $('tvc-right-btn');
    dom.feedPill = $('tvc-feed-pill');
    dom.replayBar = $('tvc-replay-bar');
    dom.replayPlayBtn = $('tvc-rp-play');
    dom.replayStatus = $('tvc-rp-status');
    dom.body = $('tvc-body');
    dom.leftbar = $('tvc-leftbar');
    dom.splitGrid = $('tvc-split-grid');
    dom.splitPane = $('tvc-split-pane');
    dom.splitHost = $('tvc-split-host');
    dom.splitLegend = $('tvc-split-legend');
    dom.mainHost = $('tvc-main-host');
    dom.legendSym = $('tvc-legend-sym');
    dom.legendPrice = $('tvc-legend-price');
    dom.legendOhlc = $('tvc-legend-ohlc');
    dom.indChips = $('tvc-ind-chips');
    dom.subpanes = $('tvc-subpanes');
    dom.toast = $('tvc-toast');
    dom.wlList = $('tvc-wl-list');
    dom.tapeSummary = $('tvc-tape-summary');
    dom.tapeList = $('tvc-tape-list');
    dom.alertsList = $('tvc-alerts-list');
    dom.stratBody = $('tvc-strat-body');
    dom.codeArea = $('tvc-strat-code');
    dom.stratKpis = $('tvc-strat-kpis');
    dom.stratTrades = $('tvc-strat-trades');
    dom.modalBackdrop = $('tvc-modal-backdrop');
    dom.modalTitle = $('tvc-modal-title');
    dom.modalInput = $('tvc-modal-input');
    dom.modalCats = $('tvc-modal-cats');
    dom.modalList = $('tvc-modal-list');

    if (window.IWSMIndicators && dom.codeArea) {
      dom.codeArea.value = window.IWSMIndicators.STRATEGY_PRESETS[state.strategyPreset].code;
    }

    // Event Wiring
    dom.symBtn.addEventListener('click', () => openSymbolModal('symbol'));
    dom.tfGroup.addEventListener('click', e => {
      const btn = e.target.closest('[data-tf]');
      if (btn) selectTimeframe(btn.dataset.tf);
    });
    dom.chartType.addEventListener('change', () => {
      state.chartType = dom.chartType.value;
      savePrefs();
      renderMainSeries();
    });
    dom.indBtn.addEventListener('click', openIndicatorsModal);
    dom.compareBtn.addEventListener('click', () => {
      if (state.compareSymbol) applyCompareSymbol(null);
      else openSymbolModal('compare');
    });
    dom.replayBtn.addEventListener('click', () => state.replayActive ? stopReplay() : startReplay());
    $('tvc-rp-play').addEventListener('click', () => toggleReplayPlay());
    $('tvc-rp-step').addEventListener('click', () => stepReplay(1));
    $('tvc-rp-step5').addEventListener('click', () => stepReplay(5));
    $('tvc-rp-exit').addEventListener('click', () => stopReplay());

    dom.splitBtn.addEventListener('click', () => {
      state.splitMode = !state.splitMode;
      dom.splitBtn.classList.toggle('is-active', state.splitMode);
      renderSplitPane();
    });

    dom.scaleBtn.addEventListener('click', () => {
      state.scaleMode = (state.scaleMode + 1) % 3;
      const labels = ['Auto', 'Log', '%'];
      dom.scaleBtn.textContent = labels[state.scaleMode];
      if (state.mainChart) state.mainChart.priceScale('right').applyOptions({ mode: state.scaleMode });
    });

    dom.shotBtn.addEventListener('click', () => {
      if (!state.mainChart || typeof state.mainChart.takeScreenshot !== 'function') return;
      try {
        const canvas = state.mainChart.takeScreenshot();
        const a = document.createElement('a');
        a.download = `IWSM-${state.symbol}-${state.tf}.png`;
        a.href = canvas.toDataURL('image/png');
        a.click();
        showToast('Saved chart PNG screenshot');
      } catch {
        showToast('Screenshot failed in this browser');
      }
    });

    dom.fsBtn.addEventListener('click', () => {
      dom.shell.classList.toggle('is-fullscreen');
      setTimeout(resizeCharts, 60);
    });

    dom.rightBtn.addEventListener('click', () => {
      state.rightOpen = !state.rightOpen;
      dom.body.classList.toggle('no-right', !state.rightOpen);
      setTimeout(resizeCharts, 60);
    });

    // Left drawing toolbar
    dom.leftbar.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn || !state.drawLayer) return;
      if (btn.dataset.tool) {
        state.drawLayer.setTool(btn.dataset.tool);
        if (btn.dataset.tool !== 'cursor') showToast(`Drawing: ${btn.title} (click chart to place, Esc to cancel)`);
      } else if (btn.dataset.action === 'magnet') {
        state.drawLayer.setMagnet(!state.drawLayer.magnet);
        showToast(state.drawLayer.magnet ? 'Magnet OHLC snap enabled' : 'Magnet snap disabled');
      } else if (btn.dataset.action === 'undo') {
        state.drawLayer.undo();
      } else if (btn.dataset.action === 'clear') {
        state.drawLayer.clear();
        showToast('Cleared drawings for ' + state.symbol);
      }
    });

    // Indicator chips & subpane removal
    root.addEventListener('click', e => {
      const rmInd = e.target.closest('[data-rm-ind]');
      if (rmInd) {
        state.indicators = state.indicators.filter(x => x !== rmInd.dataset.rmInd);
        savePrefs();
        renderMainSeries();
        return;
      }
      const rmSub = e.target.closest('[data-rm-sub]');
      if (rmSub) {
        state.subIndicators = state.subIndicators.filter(x => x !== rmSub.dataset.rmSub);
        savePrefs();
        renderMainSeries();
        return;
      }
      const pickSplit = e.target.closest('[data-action="pick-split"]');
      if (pickSplit) { openSymbolModal('split'); return; }
      const jumpBtc = e.target.closest('[data-jump-btc]');
      if (jumpBtc) { selectSymbol('BTCUSDT', 'crypto'); return; }
      const delAl = e.target.closest('[data-del-alert]');
      if (delAl) {
        state.alerts.splice(Number(delAl.dataset.delAlert), 1);
        saveAlerts();
        renderAlerts();
      }
    });

    // Right sidebar tabs & watchlist
    root.querySelector('.tvc-rtabs').addEventListener('click', e => {
      const btn = e.target.closest('[data-rtab]');
      if (!btn) return;
      state.rightTab = btn.dataset.rtab;
      for (const b of root.querySelectorAll('.tvc-rtab')) b.classList.toggle('is-active', b === btn);
      $('tvc-rp-watchlist').hidden = state.rightTab !== 'watchlist';
      $('tvc-rp-tape').hidden = state.rightTab !== 'tape';
      $('tvc-rp-alerts').hidden = state.rightTab !== 'alerts';
      if (state.rightTab === 'tape') renderTape();
      if (state.rightTab === 'alerts') {
        const sEl = $('tvc-alert-sym');
        if (sEl) sEl.textContent = state.symbol;
        renderAlerts();
      }
    });

    $('tvc-wl-cats').addEventListener('click', e => {
      const btn = e.target.closest('[data-wlcat]');
      if (!btn) return;
      state.wlCat = btn.dataset.wlcat;
      for (const b of $('tvc-wl-cats').querySelectorAll('[data-wlcat]')) b.classList.toggle('is-active', b === btn);
      renderWatchlist();
      refreshQuotes();
    });

    dom.wlList.addEventListener('click', e => {
      const row = e.target.closest('[data-wl-sym]');
      if (row) selectSymbol(row.dataset.wlSym, row.dataset.wlMkt);
    });
    dom.wlList.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const row = e.target.closest('[data-wl-sym]');
      if (row) {
        e.preventDefault();
        selectSymbol(row.dataset.wlSym, row.dataset.wlMkt);
      }
    });

    // Price alerts form
    $('tvc-alert-form').addEventListener('submit', e => {
      e.preventDefault();
      const priceEl = $('tvc-alert-price');
      const price = Number(priceEl.value);
      const cond = $('tvc-alert-cond').value;
      if (!Number.isFinite(price) || price <= 0) {
        priceEl.setAttribute('aria-invalid', 'true');
        priceEl.focus();
        if (window.IWSMFeedback) window.IWSMFeedback.error('Enter a valid target price greater than 0.');
        else showToast('Error: enter a valid target price greater than 0.');
        return;
      }
      priceEl.removeAttribute('aria-invalid');
      state.alerts.push({ symbol: state.symbol, cond, price, triggered: false });
      saveAlerts();
      priceEl.value = '';
      renderAlerts();
      if (window.IWSMFeedback) window.IWSMFeedback.success(`Alert set: ${state.symbol} ${cond} ${fmtPlain(price)}`);
      else showToast(`Alert set: ${state.symbol} ${cond} ${fmtPlain(price)}`);
    });

    // Strategy Editor & Tester
    $('tvc-strat-toggle').addEventListener('click', () => {
      state.strategyOpen = !state.strategyOpen;
      dom.stratBody.hidden = !state.strategyOpen;
      $('tvc-strat-toggle').textContent = state.strategyOpen
        ? 'Pine / JS Strategy Editor & Backtester ▴'
        : 'Pine / JS Strategy Editor & Backtester ▾';
      if (state.strategyOpen && !state.strategyResult) executeStrategy(true);
    });

    $('tvc-strat-preset').addEventListener('change', e => {
      const k = e.target.value;
      if (window.IWSMIndicators && window.IWSMIndicators.STRATEGY_PRESETS[k]) {
        state.strategyPreset = k;
        dom.codeArea.value = window.IWSMIndicators.STRATEGY_PRESETS[k].code;
        if (state.strategyOpen) executeStrategy(false);
      }
    });

    $('tvc-strat-run').addEventListener('click', () => {
      if (!state.strategyOpen) {
        state.strategyOpen = true;
        dom.stratBody.hidden = false;
        $('tvc-strat-toggle').textContent = 'Pine / JS Strategy Editor & Backtester ▴';
      }
      executeStrategy(false);
    });

    $('tvc-strat-clear').addEventListener('click', () => {
      state.strategyResult = null;
      if (state.mainSeries) { try { state.mainSeries.setMarkers([]); } catch {} }
      if (dom.stratKpis) dom.stratKpis.innerHTML = '';
      if (dom.stratTrades) dom.stratTrades.innerHTML = '';
      showToast('Cleared strategy markers');
    });

    // Modal handlers
    const closeModal = () => { dom.modalBackdrop.hidden = true; };
    $('tvc-modal-close').addEventListener('click', closeModal);
    dom.modalBackdrop.addEventListener('click', e => { if (e.target === dom.modalBackdrop) closeModal(); });
    dom.modalInput.addEventListener('input', () => {
      if (state.modalMode === 'indicators') renderIndicatorModalList(dom.modalInput.value);
      else renderSymbolModalList(dom.modalInput.value, modalCat);
    });
    dom.modalCats.addEventListener('click', e => {
      const btn = e.target.closest('[data-mcat]');
      if (!btn) return;
      modalCat = btn.dataset.mcat;
      for (const b of dom.modalCats.querySelectorAll('[data-mcat]')) b.classList.toggle('is-active', b === btn);
      renderSymbolModalList(dom.modalInput.value, modalCat);
    });
    dom.modalList.addEventListener('click', e => {
      const symBtn = e.target.closest('[data-pick-sym]');
      if (symBtn) {
        const s = symBtn.dataset.pickSym;
        const m = symBtn.dataset.pickMkt;
        closeModal();
        if (state.modalMode === 'compare') applyCompareSymbol(s);
        else if (state.modalMode === 'split') { state.splitSymbol = s; renderSplitPane(); }
        else selectSymbol(s, m);
        return;
      }
      const indBtn = e.target.closest('[data-toggle-ind]');
      if (indBtn) {
        const id = indBtn.dataset.toggleInd;
        const pane = indBtn.dataset.indPane;
        if (pane === 'sub') {
          if (state.subIndicators.includes(id)) state.subIndicators = state.subIndicators.filter(x => x !== id);
          else {
            if (state.subIndicators.length >= 3) {
              const dropped = state.subIndicators[0];
              const dMeta = window.IWSMIndicators?.CATALOG?.find(x => x.id === dropped);
              showToast(`Max 3 sub-pane indicators shown — replaced ${dMeta ? dMeta.name : dropped.toUpperCase()}.`);
            }
            state.subIndicators = [...state.subIndicators.slice(-2), id]; // keep up to 3 stacked sub-panes crisp
          }
        } else {
          if (state.indicators.includes(id)) state.indicators = state.indicators.filter(x => x !== id);
          else state.indicators = [...state.indicators, id];
        }
        savePrefs();
        renderIndicatorModalList(dom.modalInput.value);
        renderMainSeries();
      }
    });

    // Keyboard shortcut `/` to search symbols
    window.addEventListener('keydown', e => {
      if (root.hidden) return;
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        openSymbolModal('symbol');
      } else if (e.key === 'Escape' && !dom.modalBackdrop.hidden) {
        closeModal();
      }
    });

    // Resize & Theme observers
    if (window.ResizeObserver) {
      state.resizeObs = new ResizeObserver(() => resizeCharts());
      state.resizeObs.observe(dom.mainHost);
    }
    window.addEventListener('resize', resizeCharts);
    new MutationObserver(() => applyChartTheme()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    // Load full backend symbol directory if connected
    if (canUseLiveBackend()) {
      fetch(apiUrl('/api/charts/symbols?limit=300'), { cache: 'no-store' })
        .then(r => r.ok ? r.json() : null)
        .then(d => {
          if (d && Array.isArray(d.symbols) && d.symbols.length) {
            state.catalog = d.symbols;
            renderWatchlist();
          }
        }).catch(() => {});
    }

    // 1-Second Live Refresh Sync for non-crypto live feeds (when live backend connected)
    if (window.IWSMLiveSync && typeof window.IWSMLiveSync.register === 'function') {
      state.pollUnreg = window.IWSMLiveSync.register('market-charts-1s', async () => {
        if (root.hidden || state.replayActive) return { skipped: true };
        if (state.symbolInfo.market === 'crypto') return { skipped: true }; // Crypto streams via live WebSocket!
        if (state.feedMode === 'error' || state.feedMode === 'loading') return { skipped: true };
        if (!canUseLiveBackend()) return { skipped: true };
        const live = await fetchBackendCandles(state.symbol, state.symbolInfo.market, state.tf, 500);
        if (live && live.bars.length) {
          state.bars = live.bars;
          const last = live.bars[live.bars.length - 1];
          updateLastBarOnChart(last);
          checkPriceAlerts(state.symbol, last.close);
        }
      }, { intervalMs: 1000 });
    }

    window.addEventListener('iwsm:live-api-changed', e => {
      if (e && e.detail && e.detail.connected && state.mounted) {
        if (state.symbolInfo.market !== 'crypto' && state.feedMode !== 'live-1s' && state.feedMode !== 'closed') {
          selectSymbol(state.symbol, state.symbolInfo.market);
        }
        refreshQuotes();
      }
    });

    // Initial render
    buildMainChart();
    renderWatchlist();
    renderAlerts();
    refreshQuotes();
    setInterval(() => { if (!root.hidden && !document.hidden) refreshQuotes(); }, 15000);
    selectSymbol(state.symbol, state.symbolInfo.market);
  }

  function ensureMountedWhenVisible() {
    const root = document.getElementById(HOST_ID);
    if (!root || root.hidden) return;
    if (!state.mounted) mount();
    else setTimeout(resizeCharts, 50);
  }

  window.addEventListener('hashchange', () => {
    const mHash = location.hash.match(/^#charts\/([A-Za-z0-9^.=_\-&]+)/i);
    if (mHash) {
      const targetSym = mHash[1].toUpperCase();
      ensureMountedWhenVisible();
      if (state.mounted && targetSym !== state.symbol) {
        selectSymbol(targetSym);
      }
    }
  });

  window.addEventListener('iwsm:lab-view-changed', e => {
    if (e && e.detail && e.detail.view === HOST_ID) {
      ensureMountedWhenVisible();
    }
  });

  window.IWSMCharts = {
    openSymbol(sym, market) {
      location.hash = '#market-charts';
      ensureMountedWhenVisible();
      setTimeout(() => selectSymbol(sym, market), 60);
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureMountedWhenVisible);
  } else {
    ensureMountedWhenVisible();
  }
})();
