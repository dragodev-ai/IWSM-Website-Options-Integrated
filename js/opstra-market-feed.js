/* IWSM Shared Market Data Feed for Opstra Strategy Builder & Opstra Portfolio
 * Serves real verified NSE/BSE quotes, chains, expiries, historical Futures/Spot series,
 * and Black-Scholes IV/Greeks/ITM Prob from local FastAPI when connected, or seamlessly
 * from the verified 227-stock GitHub Pages cache when running statically. Zero fake prices.
 */
(function (root) {
  'use strict';

  const CACHE_VER = '20270102-v2';
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_UPPER = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  const COMPANY_ALIASES = {
    NIFTY: ['NIFTY 50', 'NIFTY50', 'NSE NIFTY'],
    BANKNIFTY: ['NIFTY BANK', 'BANK NIFTY', 'BANKNIFTY'],
    FINNIFTY: ['NIFTY FIN SERVICE', 'FIN NIFTY', 'FINANCIAL SERVICES'],
    MIDCPNIFTY: ['NIFTY MID SELECT', 'MIDCAP NIFTY', 'MIDCP NIFTY'],
    NIFTYNXT50: ['NIFTY NEXT 50', 'NEXT 50'],
    SENSEX: ['BSE SENSEX', 'SENSEX 30'],
    INFY: ['INFOSYS', 'INFOSYS LIMITED', 'INFOSYS LTD'],
    TCS: ['TATA CONSULTANCY', 'TATA CONSULTANCY SERVICES'],
    RELIANCE: ['RELIANCE INDUSTRIES', 'RIL'],
    HDFCBANK: ['HDFC BANK', 'HDFC'],
    ICICIBANK: ['ICICI BANK', 'ICICI'],
    SBIN: ['STATE BANK OF INDIA', 'STATE BANK', 'SBI'],
    AXISBANK: ['AXIS BANK'],
    KOTAKBANK: ['KOTAK MAHINDRA BANK', 'KOTAK BANK', 'KOTAK'],
    INDUSINDBK: ['INDUSIND BANK', 'INDUSIND'],
    BANKBARODA: ['BANK OF BARODA', 'BOB'],
    PNB: ['PUNJAB NATIONAL BANK'],
    BAJFINANCE: ['BAJAJ FINANCE'],
    BAJAJFINSV: ['BAJAJ FINSERV'],
    'BAJAJ-AUTO': ['BAJAJ AUTO'],
    BHARTIARTL: ['BHARTI AIRTEL', 'AIRTEL'],
    HINDUNILVR: ['HINDUSTAN UNILEVER', 'HUL'],
    ITC: ['ITC LIMITED'],
    LT: ['LARSEN AND TOUBRO', 'LARSEN & TOUBRO', 'L&T'],
    'M&M': ['MAHINDRA AND MAHINDRA', 'MAHINDRA & MAHINDRA', 'MAHINDRA'],
    MARUTI: ['MARUTI SUZUKI', 'MARUTI'],
    TATAMOTORS: ['TATA MOTORS'],
    TMPV: ['TATA MOTORS', 'TATAMOTORS', 'TATA MOTORS PASSENGER VEHICLES'],
    TATASTEEL: ['TATA STEEL'],
    TATAPOWER: ['TATA POWER'],
    SUNPHARMA: ['SUN PHARMACEUTICAL', 'SUN PHARMA'],
    DRREDDY: ['DR REDDYS', 'DR REDDY'],
    CIPLA: ['CIPLA LIMITED'],
    WIPRO: ['WIPRO LIMITED'],
    HCLTECH: ['HCL TECHNOLOGIES', 'HCL TECH'],
    TECHM: ['TECH MAHINDRA'],
    ADANIENT: ['ADANI ENTERPRISES'],
    ADANIPORTS: ['ADANI PORTS'],
    ADANIGREEN: ['ADANI GREEN'],
    ASIANPAINT: ['ASIAN PAINTS'],
    TITAN: ['TITAN COMPANY'],
    ULTRACEMCO: ['ULTRATECH CEMENT', 'ULTRATECH'],
    TRENT: ['TRENT LIMITED', 'WESTSIDE'],
    ETERNAL: ['ZOMATO', 'ETERNAL LIMITED'],
    IDEA: ['VODAFONE IDEA', 'VI'],
    NTPC: ['NTPC LIMITED'],
    ONGC: ['OIL AND NATURAL GAS'],
    COALINDIA: ['COAL INDIA'],
    HAL: ['HINDUSTAN AERONAUTICS'],
    BEL: ['BHARAT ELECTRONICS'],
    DLF: ['DLF LIMITED'],
    BSE: ['BSE LIMITED'],
    MCX: ['MULTI COMMODITY EXCHANGE'],
    CDSL: ['CENTRAL DEPOSITORY'],
  };

  const STATIC_REPLAY_SYMS = new Set([
    'ADANIGREEN', 'AXISBANK', 'BAJFINANCE', 'BANKNIFTY', 'FINNIFTY',
    'HDFCBANK', 'ICICIBANK', 'IDEA', 'INFY', 'LT', 'MIDCPNIFTY',
    'NIFTY', 'NIFTYNXT50', 'RELIANCE', 'SBIN', 'SENSEX', 'TCS',
  ]);

  let apiBase = '';
  let apiChecked = false;
  let apiConnected = false;
  let brokerConnectedCache = null;
  let brokerConnectedAt = 0;
  let instrumentsPromise = null;
  let expiriesCache = null;
  let fnoBundlePromise = null;
  const symbolCache = new Map();
  const expiriesLiveCache = new Map();
  const candlesLiveCache = new Map();
  const staticReplayRaw = new Map();

  function todayIST() {
    return new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  }

  function nowISTStamp() {
    const d = new Date(Date.now() + 19800000);
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const mon = MONTHS_SHORT[d.getUTCMonth()];
    const yyyy = d.getUTCFullYear();
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${dd}-${mon}-${yyyy} ${hh}:${mm}`;
  }

  function isoToDDMMYYYY(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    return m ? `${m[3]}-${m[2]}-${m[1]}` : String(iso || '');
  }

  function parseUserDate(raw) {
    const s = String(raw || '').trim();
    let y = 0, mo = 0, da = 0;
    let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (m) { y = +m[1]; mo = +m[2]; da = +m[3]; }
    else {
      m = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(s);
      if (m) { da = +m[1]; mo = +m[2]; y = +m[3]; }
    }
    if (!y || y < 1970 || y > 2100 || mo < 1 || mo > 12 || da < 1 || da > 31) return '';
    const dt = new Date(Date.UTC(y, mo - 1, da));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== da) return '';
    return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
  }

  function isoToOpstraExpiry(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return String(iso || '').toUpperCase();
    return `${m[3]}${MONTHS_UPPER[Number(m[2]) - 1]}${m[1]}`;
  }

  function isoToBrokerCode(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return String(iso || '').toUpperCase();
    return `${m[3]}${MONTHS_UPPER[Number(m[2]) - 1]}${m[1].slice(2)}`;
  }

  function brokerCodeToIso(code) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(code || '')) return code;
    const m = /^(\d{2})([A-Z]{3})(\d{2,4})$/i.exec(String(code || '').trim());
    if (!m) return '';
    const idx = MONTHS_UPPER.indexOf(m[2].toUpperCase());
    if (idx < 0) return '';
    const yr = m[3].length === 2 ? '20' + m[3] : m[3];
    return `${yr}-${String(idx + 1).padStart(2, '0')}-${m[1]}`;
  }

  function formatStampDDMMMYYYY(stamp) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(String(stamp || ''));
    if (!m) return String(stamp || '');
    return `${m[3]}-${MONTHS_SHORT[Number(m[2]) - 1]}-${m[1]}${m[4] ? ' ' + m[4] : ''}`;
  }

  function dteBetween(fromIso, toIso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromIso || '') || !/^\d{4}-\d{2}-\d{2}$/.test(toIso || '')) return 0;
    return Math.round((Date.parse(toIso + 'T00:00:00Z') - Date.parse(fromIso + 'T00:00:00Z')) / 86400000);
  }

  let lastDetectFailAt = 0;
  async function detectApiBase() {
    if (root.IWSMLiveSync?.probeBackend) {
      const res = await root.IWSMLiveSync.probeBackend(false);
      apiBase = res?.apiBase || '';
      apiConnected = Boolean(res?.connected);
      apiChecked = true;
      return apiBase;
    }
    if (apiChecked && (apiConnected || Date.now() - lastDetectFailAt < 10000)) return apiBase;
    const h = root.location?.hostname || '';
    const isLocal = /^(127\.0\.0\.1|localhost)$/i.test(h);
    if (!isLocal && root.location?.protocol !== 'file:') {
      apiChecked = true;
      return '';
    }
    const candidates = isLocal ? [''] : ['http://127.0.0.1:4174'];
    for (const c of candidates) {
      try {
        const r = await fetch(c + '/api/aliceblue/health', { signal: AbortSignal.timeout(900) });
        if (r.ok && (r.headers.get('content-type') || '').includes('application/json')) {
          apiBase = c;
          apiConnected = true;
          apiChecked = true;
          return apiBase;
        }
      } catch {}
    }
    apiConnected = false;
    apiChecked = true;
    lastDetectFailAt = Date.now();
    return '';
  }

  root.addEventListener?.('iwsm:live-api-changed', e => {
    apiBase = e?.detail?.apiBase || '';
    apiConnected = Boolean(e?.detail?.connected);
    apiChecked = true;
    symbolCache.clear();
    expiriesLiveCache.clear();
    candlesLiveCache.clear();
  });

  async function tryBackendJson(pathAndQuery) {
    await detectApiBase();
    if (!apiConnected && !apiBase) return null;
    try {
      const isCross = Boolean(apiBase) && apiBase !== (root.location?.origin || '');
      const r = await fetch((apiBase || '') + pathAndQuery, {
        credentials: isCross ? 'omit' : 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok || !(r.headers.get('content-type') || '').includes('application/json')) return null;
      return await r.json();
    } catch {
      return null;
    }
  }

  async function loadFnoBundle() {
    if (root.IWSMFnoArchiveBundle) return root.IWSMFnoArchiveBundle;
    if (fnoBundlePromise) return fnoBundlePromise;
    fnoBundlePromise = (async () => {
      if (root.location?.protocol !== 'file:') {
        try {
          const r = await fetch('assets/market-cache/fno-all-archive.json?v=' + CACHE_VER);
          if (r.ok) {
            root.IWSMFnoArchiveBundle = await r.json();
            return root.IWSMFnoArchiveBundle;
          }
        } catch {}
      }
      if (typeof document !== 'undefined') {
        await new Promise(resolve => {
          const sc = document.createElement('script');
          sc.src = 'js/fno-archive-bundle.js?v=' + CACHE_VER;
          sc.onload = resolve;
          sc.onerror = resolve;
          document.head.appendChild(sc);
        });
      }
      return root.IWSMFnoArchiveBundle || null;
    })().finally(() => { fnoBundlePromise = null; });
    return fnoBundlePromise;
  }

  async function loadInstruments() {
    if (instrumentsPromise) return instrumentsPromise;
    instrumentsPromise = (async () => {
      let list = [];
      const live = await tryBackendJson('/api/aliceblue/instruments');
      if (Array.isArray(live?.instruments) && live.instruments.length) {
        list = live.instruments;
      } else {
        try {
          const r = await fetch('assets/market-cache/instruments.json?v=' + CACHE_VER);
          if (r.ok) {
            const j = await r.json();
            if (Array.isArray(j?.instruments)) list = j.instruments;
          }
        } catch {}
      }
      const map = new Map();
      for (const x of list) {
        if (x.chainAvailable === false) continue;
        if (x.exchange === 'nse_fo' || (x.exchange === 'bse_fo' && x.symbol === 'SENSEX')) {
          const key = x.exchange + '|' + x.symbol;
          if (!map.has(key)) map.set(key, x);
        }
      }
      const bundle = await loadFnoBundle();
      if (bundle?.symbols) {
        for (const [sym, info] of Object.entries(bundle.symbols)) {
          const key = 'nse_fo|' + sym;
          if (!map.has(key)) {
            map.set(key, {
              symbol: sym,
              underlying: sym,
              exchange: 'nse_fo',
              kind: ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTYNXT50'].includes(sym) ? 'index' : 'stock',
              lotSize: info.l || 1,
            });
          }
        }
      }
      if (!map.has('nse_fo|NIFTY')) {
        map.set('nse_fo|NIFTY', { symbol: 'NIFTY', underlying: 'NIFTY', exchange: 'nse_fo', kind: 'index', lotSize: 65 });
      }
      return [...map.values()].sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'index' ? -1 : 1;
        if (a.exchange !== b.exchange) return a.exchange === 'nse_fo' ? -1 : 1;
        return a.symbol.localeCompare(b.symbol);
      });
    })();
    return instrumentsPromise;
  }

  function aliasesFor(sym) {
    return COMPANY_ALIASES[String(sym || '').toUpperCase()] || [];
  }

  function searchInstruments(instruments, query) {
    const q = String(query || '').trim().toUpperCase();
    if (!q) return instruments;
    const matched = instruments.filter(x => {
      const s = String(x.symbol || '').toUpperCase();
      const u = String(x.underlying || '').toUpperCase();
      if (s.includes(q) || u.includes(q)) return true;
      return aliasesFor(s).some(a => a.includes(q));
    });
    return matched.sort((a, b) => {
      const score = item => {
        const s = item.symbol.toUpperCase();
        if (s === q) return 0;
        if (aliasesFor(s).some(al => al === q || al.startsWith(q))) return 1;
        if (s.startsWith(q)) return 2;
        return 3;
      };
      const diff = score(a) - score(b);
      if (diff !== 0) return diff;
      if (a.exchange !== b.exchange) return a.exchange === 'nse_fo' ? -1 : 1;
      return a.symbol.localeCompare(b.symbol);
    });
  }

  function computeOptionRowAnalytics(type, refPrice, strike, ltp, dteDays, ratePct = 6.5, useFut = false, existingIv = null) {
    const E = root.IWSMStrategy;
    const Q = root.IWSMResearch;
    const r = ratePct / 100;
    const q = useFut ? r : 0;
    const days = Math.max(0.05, dteDays);
    let iv = null;
    if (Number.isFinite(existingIv) && existingIv > 0) {
      iv = existingIv > 1.5 ? existingIv / 100 : existingIv;
    } else if (Q && Number.isFinite(refPrice) && refPrice > 0 && Number.isFinite(ltp) && ltp > 0) {
      iv = Q.impliedVolatility(type, refPrice, strike, days, ltp, r, q);
      if ((iv === null || !Number.isFinite(iv) || iv <= 0) && !useFut) {
        // Retry with Black-76 (q = r) when near-expiry spot parity differs slightly from futures parity
        iv = Q.impliedVolatility(type, refPrice, strike, days, ltp, r, r);
      }
    }
    if (iv !== null && Number.isFinite(iv) && iv > 0 && E) {
      const g = E.greeks(type, refPrice, strike, days, iv, r, q, useFut);
      const T = days / 365;
      const sq = Math.sqrt(T);
      const d2 = (Math.log(refPrice / strike) + (r - q - iv * iv / 2) * T) / (iv * sq);
      const itmProb = type === 'CE' ? E.cdf(d2) * 100 : E.cdf(-d2) * 100;
      return { iv: iv * 100, delta: g.delta, gamma: g.gamma, theta: g.theta, vega: g.vega, itmProb };
    }
    const itm = type === 'CE' ? (refPrice > strike ? 100 : refPrice < strike ? 0 : 50) : (refPrice < strike ? 100 : refPrice > strike ? 0 : 50);
    const delta = type === 'CE' ? itm / 100 : -(itm / 100);
    return { iv: null, delta, gamma: 0, theta: 0, vega: 0, itmProb: itm };
  }

  function buildChainRowsFromContracts(contracts, refPrice, asOfIso, expiryIso, useFut) {
    const dte = Math.max(0.15, dteBetween(asOfIso, expiryIso));
    const byStrike = new Map();
    for (const c of contracts) {
      if (c.type !== 'CE' && c.type !== 'PE') continue;
      if (!(c.strike > 0)) continue;
      let row = byStrike.get(c.strike);
      if (!row) {
        row = { strike: c.strike, ce: null, pe: null };
        byStrike.set(c.strike, row);
      }
      const key = c.type === 'CE' ? 'ce' : 'pe';
      row[key] = {
        ltp: Number(c.close) || 0,
        oi: Number.isFinite(c.oi) ? c.oi : null,
        volume: Number.isFinite(c.volume) ? c.volume : null,
        lotSize: c.lotSize || null,
        rawIv: Number.isFinite(c.iv) ? c.iv : null,
      };
    }
    const strikes = [...byStrike.keys()].sort((a, b) => a - b);
    return strikes.map(k => {
      const row = byStrike.get(k);
      const ceAna = row.ce && row.ce.ltp > 0 ? computeOptionRowAnalytics('CE', refPrice, k, row.ce.ltp, dte, 6.5, useFut, row.ce.rawIv) : null;
      const peAna = row.pe && row.pe.ltp > 0 ? computeOptionRowAnalytics('PE', refPrice, k, row.pe.ltp, dte, 6.5, useFut, row.pe.rawIv) : null;
      return {
        strike: k,
        ce: row.ce ? { ...row.ce, ...(ceAna || { iv: null, delta: null, gamma: 0, theta: 0, vega: 0, itmProb: null }) } : null,
        pe: row.pe ? { ...row.pe, ...(peAna || { iv: null, delta: null, gamma: 0, theta: 0, vega: 0, itmProb: null }) } : null,
      };
    });
  }

  function extractBundleHistoryAndChains(bundle, sym) {
    const entry = bundle?.symbols?.[sym] || (sym === 'TATAMOTORS' ? bundle?.symbols?.TMPV : null);
    const dates = bundle?.dates || [];
    if (!entry || !dates.length) return null;
    const typeNames = ['CE', 'PE', 'FUT'];
    const uMap = new Map();
    for (const [dIdx, close] of entry.u || []) {
      if (dates[dIdx] && close > 0) uMap.set(dates[dIdx], close);
    }

    // Build daily futures/spot series & daily ATM IV series for IV Percentile & Charts
    const byDateContracts = new Map();
    for (const [dIdx, eIdx, tCode, strike, close, oi, vol] of entry.c || []) {
      const dt = dates[dIdx];
      const expIso = entry.e[eIdx];
      if (!dt || !expIso) continue;
      let arr = byDateContracts.get(dt);
      if (!arr) { arr = []; byDateContracts.set(dt, arr); }
      arr.push({
        date: dt,
        expiry: expIso,
        type: typeNames[tCode] || 'CE',
        strike: tCode === 2 ? 0 : strike,
        close,
        oi,
        volume: vol,
        lotSize: entry.l,
      });
    }

    const sortedDays = [...byDateContracts.keys()].sort();
    const priceHistory = [];
    const ivHistory = [];
    const Q = root.IWSMResearch;

    for (const dt of sortedDays) {
      const rows = byDateContracts.get(dt) || [];
      const spot = uMap.get(dt) || null;
      const futs = rows.filter(r => r.type === 'FUT' && r.expiry >= dt && r.close > 0).sort((a, b) => a.expiry.localeCompare(b.expiry));
      const futClose = futs[0]?.close || null;
      const refPx = spot || futClose;
      if (refPx > 0) {
        priceHistory.push({ date: dt, spot: spot || refPx, futures: futClose || refPx, close: futClose || refPx });
      }
      // Compute ATM IV for that date using front unexpired expiry
      const activeExps = [...new Set(rows.filter(r => r.type !== 'FUT' && r.expiry > dt).map(r => r.expiry))].sort();
      const fExp = activeExps[0];
      if (fExp && refPx > 0 && Q) {
        const opts = rows.filter(r => r.expiry === fExp && r.type !== 'FUT' && r.close > 0);
        const strikes = [...new Set(opts.map(o => o.strike))];
        if (strikes.length) {
          const atm = strikes.reduce((best, k) => (Math.abs(k - refPx) < Math.abs(best - refPx) ? k : best), strikes[0]);
          const dte = Math.max(1, dteBetween(dt, fExp));
          const ce = opts.find(o => o.type === 'CE' && o.strike === atm);
          const pe = opts.find(o => o.type === 'PE' && o.strike === atm);
          const ivs = [
            ce ? Q.impliedVolatility('CE', refPx, atm, dte, ce.close, 0.065, spot ? 0 : 0.065) : null,
            pe ? Q.impliedVolatility('PE', refPx, atm, dte, pe.close, 0.065, spot ? 0 : 0.065) : null,
          ].filter(x => Number.isFinite(x) && x > 0.01 && x < 3);
          if (ivs.length) {
            ivHistory.push({ date: dt, spot: refPx, iv: Number(((ivs.reduce((a, b) => a + b, 0) / ivs.length) * 100).toFixed(2)) });
          }
        }
      }
    }

    const latestDay = sortedDays.at(-1) || '';
    const latestRows = byDateContracts.get(latestDay) || [];
    const latestSpot = uMap.get(latestDay) || null;
    const prevDay = sortedDays.length >= 2 ? sortedDays[sortedDays.length - 2] : '';
    const prevSpot = prevDay ? (uMap.get(prevDay) || null) : null;
    const latestFuts = latestRows.filter(r => r.type === 'FUT' && r.expiry >= latestDay && r.close > 0).sort((a, b) => a.expiry.localeCompare(b.expiry));
    const futMap = {};
    for (const f of latestFuts) futMap[f.expiry] = f.close;
    const latestExps = [...new Set(latestRows.filter(r => r.type !== 'FUT' && r.expiry >= latestDay).map(r => r.expiry))].sort();
    const chainsByExpiry = {};
    const refPx = latestSpot || latestFuts[0]?.close || 0;
    for (const expIso of latestExps) {
      const expContracts = latestRows.filter(r => r.expiry === expIso && r.type !== 'FUT');
      chainsByExpiry[expIso] = buildChainRowsFromContracts(expContracts, refPx, latestDay, expIso, !latestSpot);
    }

    return {
      latestDay,
      spot: latestSpot,
      prevSpot,
      futures: latestFuts[0]?.close || null,
      futuresByExpiry: futMap,
      lotSize: entry.l || 1,
      expiries: latestExps,
      chainsByExpiry,
      priceHistory,
      ivHistory,
    };
  }

  async function loadStaticReplayRaw(sym) {
    if (!STATIC_REPLAY_SYMS.has(sym) || root.location?.protocol === 'file:') return null;
    if (staticReplayRaw.has(sym)) return staticReplayRaw.get(sym);
    try {
      const r = await fetch('assets/market-cache/replay-' + encodeURIComponent(sym) + '.json?v=' + CACHE_VER);
      if (!r.ok) return null;
      const j = await r.json();
      staticReplayRaw.set(sym, j);
      return j;
    } catch {
      return null;
    }
  }

  function extractLatestFrameFromDataset(ds, sym) {
    if (!ds?.contracts?.length) return null;
    const stamps = [...new Set(ds.contracts.filter(c => String(c.symbol || '').toUpperCase() === sym).map(c => c.timestamp || c.date).filter(Boolean))].sort();
    const latestTs = stamps.at(-1);
    if (!latestTs) return null;
    const asOfDay = String(latestTs).slice(0, 10);
    const frameRows = ds.contracts.filter(c => String(c.symbol || '').toUpperCase() === sym && (c.timestamp || c.date) === latestTs);
    const uList = (ds.underlying || []).filter(u => String(u.symbol || '').toUpperCase() === sym);
    const uRow = uList.find(u => (u.timestamp || u.date) === latestTs) || uList.at(-1);
    const spot = Number(uRow?.close) > 0 ? Number(uRow.close) : null;
    const futs = frameRows.filter(c => c.type === 'FUT' && c.close > 0).sort((a, b) => a.expiry.localeCompare(b.expiry));
    const futMap = {};
    for (const f of futs) futMap[f.expiry] = Number(f.close);
    const exps = [...new Set(frameRows.filter(c => c.type !== 'FUT' && c.expiry >= asOfDay).map(c => c.expiry))].sort();
    const refPx = spot || Number(futs[0]?.close) || 0;
    const chainsByExpiry = {};
    for (const expIso of exps) {
      chainsByExpiry[expIso] = buildChainRowsFromContracts(frameRows.filter(c => c.expiry === expIso && c.type !== 'FUT'), refPx, asOfDay, expIso, !spot);
    }
    const lotSize = frameRows.find(c => c.lotSize > 0)?.lotSize || null;
    const cap = String(ds.metadata?.capturedAt || '');
    const asOfSec = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(cap) ? cap.slice(0, 19).replace('T', ' ') : String(latestTs).replace('T', ' ');
    return { asOf: latestTs, asOfSec, asOfDay, spot, futures: Number(futs[0]?.close) || null, futuresByExpiry: futMap, lotSize, expiries: exps, chainsByExpiry };
  }

  function computeAtmIvFromChain(rows, refPrice) {
    if (!rows?.length || !(refPrice > 0)) return null;
    const atm = rows.reduce((best, r) => (Math.abs(r.strike - refPrice) < Math.abs(best.strike - refPrice) ? r : best), rows[0]);
    const vals = [atm.ce?.iv, atm.pe?.iv].filter(x => Number.isFinite(x) && x > 0);
    return vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)) : null;
  }

  function computeIvPercentile(ivHistory, currentIv) {
    if (!Number.isFinite(currentIv) || !ivHistory?.length) return null;
    const vals = ivHistory.map(p => p.iv).filter(Number.isFinite);
    if (!vals.length) return null;
    const belowOrEq = vals.filter(v => v <= currentIv).length;
    return Number(((belowOrEq / vals.length) * 100).toFixed(2));
  }

  async function isBrokerConnected() {
    if (brokerConnectedCache !== null && Date.now() - brokerConnectedAt < 45000) return brokerConnectedCache;
    const st = await tryBackendJson('/api/aliceblue/auth/status');
    brokerConnectedCache = Boolean(st?.connected);
    brokerConnectedAt = Date.now();
    return brokerConnectedCache;
  }

  async function loadExpiryChain(snapshot, expiryIso, forceRefresh = false) {
    if (!snapshot || !expiryIso) return [];
    if (!forceRefresh && snapshot.chainsByExpiry[expiryIso]?.length) return snapshot.chainsByExpiry[expiryIso];
    const sym = snapshot.symbol, exch = snapshot.exchange;
    if (exch === 'bse_fo' && !(await isBrokerConnected())) return snapshot.chainsByExpiry[expiryIso] || [];
    if (snapshot.expiries?.length && !snapshot.expiries.includes(expiryIso)) return snapshot.chainsByExpiry[expiryIso] || [];
    const code = isoToBrokerCode(expiryIso);
    const liveSnap = await tryBackendJson('/api/aliceblue/snapshot?' + new URLSearchParams({ underlying: sym, expiry: code, exch }));
    if (liveSnap?.dataset?.contracts?.length) {
      const ext = extractLatestFrameFromDataset(liveSnap.dataset, sym);
      if (ext?.chainsByExpiry?.[expiryIso]?.length) {
        snapshot.chainsByExpiry[expiryIso] = ext.chainsByExpiry[expiryIso];
        if (ext.futuresByExpiry?.[expiryIso]) snapshot.futuresByExpiry[expiryIso] = ext.futuresByExpiry[expiryIso];
        if (ext.asOfSec) snapshot.asOfSec = ext.asOfSec;
        return snapshot.chainsByExpiry[expiryIso];
      }
    }
    return snapshot.chainsByExpiry[expiryIso] || [];
  }

  async function loadSymbolSnapshot(symbol, exchange = 'nse_fo', forceRefresh = false) {
    const sym = String(symbol || 'NIFTY').trim().toUpperCase();
    const exch = String(exchange || 'nse_fo').toLowerCase() === 'bse_fo' ? 'bse_fo' : 'nse_fo';
    const key = exch + '|' + sym;
    const cached = symbolCache.get(key);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < 30000) return cached;

    const bundle = await loadFnoBundle();
    const histInfo = exch === 'nse_fo' ? extractBundleHistoryAndChains(bundle, sym) : null;

    // 1. Try live backend first (real-time NSE/BSE snapshot; cache expiries & EOD candles briefly so 1s ticks stay fast!)
    let liveExps = [];
    let liveFrame = null;
    let liveCandles = null;
    const nowMs = Date.now();
    const expCached = expiriesLiveCache.get(key);
    let expRes = (expCached && nowMs - expCached.at < 60000) ? expCached.data : null;
    if (!expRes) {
      expRes = await tryBackendJson('/api/aliceblue/expiries?' + new URLSearchParams({ underlying: sym, exch }));
      if (expRes?.expiries?.length) expiriesLiveCache.set(key, { at: nowMs, data: expRes });
    }
    const canQueryLiveChain = exch === 'nse_fo' || (await isBrokerConnected());
    if (expRes?.expiries?.length && canQueryLiveChain) {
      liveExps = [...new Set(expRes.expiries.map(brokerCodeToIso).filter(Boolean))].sort();
      const firstCode = expRes.expiries[0];
      const snapRes = await tryBackendJson('/api/aliceblue/snapshot?' + new URLSearchParams({ underlying: sym, expiry: firstCode, exch }));
      if (snapRes?.dataset) liveFrame = extractLatestFrameFromDataset(snapRes.dataset, sym);
      if (!liveFrame) {
        const endIso = todayIST();
        const startDt = new Date(Date.parse(endIso + 'T00:00:00Z') - 4 * 86400000).toISOString().slice(0, 10);
        const repRes = await tryBackendJson('/api/aliceblue/replay?' + new URLSearchParams({ underlying: sym, expiry: firstCode, start: startDt, end: endIso, exch }));
        if (repRes?.dataset) liveFrame = extractLatestFrameFromDataset(repRes.dataset, sym);
      }
      // Weekly expiries (e.g. NIFTY) carry no FUT contract — fetch live front-month monthly snapshot for real Futures Price
      if (liveFrame && !(liveFrame.futures > 0) && liveExps.length > 1) {
        const firstMonth = liveExps[0].slice(0, 7);
        const sameMonthExps = liveExps.filter(e => e.startsWith(firstMonth));
        const monthlyCandidate = sameMonthExps.at(-1) || liveExps[1];
        if (monthlyCandidate && monthlyCandidate !== liveExps[0]) {
          const mSnap = await tryBackendJson('/api/aliceblue/snapshot?' + new URLSearchParams({ underlying: sym, expiry: isoToBrokerCode(monthlyCandidate), exch }));
          const mExt = mSnap?.dataset ? extractLatestFrameFromDataset(mSnap.dataset, sym) : null;
          if (mExt) {
            if (mExt.futures > 0) liveFrame.futures = mExt.futures;
            Object.assign(liveFrame.futuresByExpiry, mExt.futuresByExpiry || {});
            for (const [mExp, mRows] of Object.entries(mExt.chainsByExpiry || {})) {
              if (mRows?.length) liveFrame.chainsByExpiry[mExp] = mRows;
            }
          }
        }
      }
      const cCached = candlesLiveCache.get(key);
      if (cCached && nowMs - cCached.at < 120000) {
        liveCandles = cCached.data;
      } else {
        const cStart = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
        const cRes = await tryBackendJson('/api/aliceblue/underlying-candles?' + new URLSearchParams({ underlying: sym, exch, start: cStart, end: todayIST(), interval: '1440' }));
        if (Array.isArray(cRes?.candles) && cRes.candles.length) {
          liveCandles = cRes.candles;
          candlesLiveCache.set(key, { at: nowMs, data: liveCandles });
        }
      }
    }

    // 2. If static mode (GitHub Pages), also inspect static replay-<SYM>.json for latest intraday snapshot!
    let staticFrame = null;
    if (!liveFrame) {
      const staticRep = await loadStaticReplayRaw(sym);
      if (staticRep?.dataset) staticFrame = extractLatestFrameFromDataset(staticRep.dataset, sym);
      if (!expiriesCache && root.location?.protocol !== 'file:') {
        try {
          const er = await fetch('assets/market-cache/expiries.json?v=' + CACHE_VER);
          if (er.ok) expiriesCache = await er.json();
        } catch {}
      }
      const expHit = expiriesCache?.[key];
      if (expHit?.expiries?.length) {
        liveExps = [...new Set(expHit.expiries.map(brokerCodeToIso).filter(Boolean))].sort();
      }
    }

    // Merge chains safely: NEVER overwrite fresher live/cached quotes with older archive quotes,
    // and never mix stale snapshot dates with live trading frames!
    const primaryFrame = liveFrame || staticFrame;
    const primaryDay = primaryFrame?.asOfDay || '';
    const isFreshLive = Boolean(liveFrame?.asOfDay && (!histInfo?.latestDay || liveFrame.asOfDay > histInfo.latestDay));
    const isFreshStatic = Boolean(!liveFrame && staticFrame?.asOfDay && (!histInfo?.latestDay || staticFrame.asOfDay > histInfo.latestDay));
    const canReuseCached = Boolean(cached && (!primaryDay || cached.asOfDay === primaryDay));
    const chainsByExpiry = {};
    if (!isFreshLive && !isFreshStatic && histInfo?.chainsByExpiry) {
      Object.assign(chainsByExpiry, histInfo.chainsByExpiry);
    } else if (histInfo?.chainsByExpiry) {
      // Only borrow archive expiries that are NOT yet loaded in live/cached frames when same or adjacent session
      for (const [expIso, rows] of Object.entries(histInfo.chainsByExpiry)) {
        if (rows?.length && (!primaryDay || dteBetween(histInfo.latestDay, primaryDay) <= 1)) {
          chainsByExpiry[expIso] = rows;
        }
      }
    }
    if (canReuseCached && cached?.chainsByExpiry) {
      Object.assign(chainsByExpiry, cached.chainsByExpiry);
    }
    const futuresByExpiry = isFreshLive
      ? (canReuseCached ? { ...(cached?.futuresByExpiry || {}) } : {})
      : { ...(histInfo?.futuresByExpiry || {}), ...(canReuseCached ? (cached?.futuresByExpiry || {}) : {}) };
    if (primaryFrame) {
      for (const [expIso, rows] of Object.entries(primaryFrame.chainsByExpiry || {})) {
        if (rows?.length) chainsByExpiry[expIso] = rows;
      }
      Object.assign(futuresByExpiry, primaryFrame.futuresByExpiry || {});
    }

    const asOf = primaryFrame?.asOf || (histInfo?.latestDay ? histInfo.latestDay + 'T15:30' : todayIST() + 'T15:30');
    const asOfDay = String(asOf).slice(0, 10);
    const minActiveDay = todayIST();
    const rawExps = [...new Set([
      ...Object.keys(chainsByExpiry),
      ...liveExps,
      ...(histInfo?.expiries || []),
    ])].sort();
    const activeTodayExps = rawExps.filter(e => e >= minActiveDay);
    const activeAsOfExps = rawExps.filter(e => e >= asOfDay);
    const expiries = activeTodayExps.length ? activeTodayExps : (activeAsOfExps.length ? activeAsOfExps : [...new Set(Object.keys(chainsByExpiry))].sort());

    // Ensure spot, futures, lotSize are populated from verified data
    const spot = primaryFrame?.spot || histInfo?.spot || primaryFrame?.futures || histInfo?.futures || null;
    const prevSpot = histInfo?.prevSpot || (histInfo?.priceHistory?.length >= 2 ? histInfo.priceHistory[histInfo.priceHistory.length - 2].spot : spot);
    const spotChangePct = spot > 0 && prevSpot > 0 ? Number((((spot - prevSpot) / prevSpot) * 100).toFixed(2)) : 0;

    // Pick front futures (prefer exact live/same-day exchange FUT quote; when live snapshot omits FUT,
    // compute no-arbitrage Put-Call Parity synthetic forward K + (CE - PE) from live monthly ATM pair — never stale archive close!)
    const futExps = Object.keys(futuresByExpiry).filter(e => e >= asOfDay && futuresByExpiry[e] > 0).sort();
    const futuresExpiry = futExps[0] || expiries[0] || '';
    let futures = (futuresExpiry && futuresByExpiry[futuresExpiry]) || primaryFrame?.futures || (isFreshLive ? null : histInfo?.futures) || null;
    if (!(futures > 0) && spot > 0) {
      const monthlyExp = expiries.filter(e => e.startsWith((expiries[0] || asOfDay).slice(0, 7))).at(-1) || expiries[0];
      const pRows = (monthlyExp && chainsByExpiry[monthlyExp]) || chainsByExpiry[expiries[0]] || [];
      if (pRows.length) {
        const atmRow = pRows.reduce((b, r) => (Math.abs(r.strike - spot) < Math.abs(b.strike - spot) ? r : b), pRows[0]);
        if (atmRow?.ce?.ltp > 0 && atmRow?.pe?.ltp > 0) {
          futures = Number((atmRow.strike + atmRow.ce.ltp - atmRow.pe.ltp).toFixed(2));
          if (monthlyExp) futuresByExpiry[monthlyExp] = futures;
        }
      }
      if (!(futures > 0)) futures = spot;
    }

    const instList = await loadInstruments();
    const instMeta = instList.find(x => x.symbol === sym && x.exchange === exch);
    const lotSize = primaryFrame?.lotSize || histInfo?.lotSize || instMeta?.lotSize || 1;

    // Default active expiry: first expiry that has loaded option chain rows
    const defaultExpiry = expiries.find(e => chainsByExpiry[e]?.length) || expiries[0] || '';
    const defaultRows = defaultExpiry ? (chainsByExpiry[defaultExpiry] || []) : [];
    const atmIv = computeAtmIvFromChain(defaultRows, spot || futures);
    const ivHistory = histInfo?.ivHistory || [];
    let ivPercentile = computeIvPercentile(ivHistory, atmIv);

    // Combine price history for Futures Chart (append latest frame date if newer)
    let priceHistory = (histInfo?.priceHistory || []).slice();
    if (spot > 0 && (!priceHistory.length || priceHistory.at(-1).date < asOfDay)) {
      priceHistory.push({ date: asOfDay, spot, futures: futures || spot, close: futures || spot });
    }
    if (liveCandles?.length && !priceHistory.length) {
      for (const c of liveCandles) {
        priceHistory.push({
          date: String(c.timestamp || c.date || '').slice(0, 10),
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          spot: c.close,
          futures: c.close,
        });
      }
    }

    // Enrich with verified multi-year EOD OHLC & 252-day rolling IV Percentile when available
    if (root.IWSMIvChart?.loadStaticEodCache) {
      try {
        const ivCache = await root.IWSMIvChart.loadStaticEodCache();
        const symRows = ivCache?.symbols?.[sym];
        if (Array.isArray(symRows) && symRows.length >= 20) {
          // Compute exact 252-day IV Percentile against current ATM IV (exact Opstra definition!)
          const trailing = symRows.slice(-252).map(r => r[5]).filter(v => Number.isFinite(v) && v > 0);
          if (Number.isFinite(atmIv) && trailing.length >= 15) {
            const below = trailing.filter(v => v < atmIv).length;
            ivPercentile = Number(((below / trailing.length) * 100).toFixed(2));
          } else {
            for (let i = symRows.length - 1; i >= 0; i--) {
              if (Number.isFinite(symRows[i][9])) { ivPercentile = symRows[i][9]; break; }
            }
          }
          // Merge full multi-year OHLC into priceHistory for Builder's FUTURES CHART candlestick tab
          const eodOhlc = symRows.map(r => ({
            date: r[0], open: r[1], high: r[2], low: r[3], close: r[4], spot: r[4], futures: r[4], iv: r[5],
          }));
          const lastEod = eodOhlc.at(-1)?.date || '';
          for (const p of priceHistory) {
            if (p.date > lastEod) eodOhlc.push(p);
          }
          priceHistory = eodOhlc;
        }
      } catch {}
    }

    const result = {
      symbol: sym,
      exchange: exch,
      asOf,
      asOfSec: primaryFrame?.asOfSec || String(asOf).replace('T', ' '),
      asOfDay,
      spot,
      prevSpot,
      spotChangePct,
      futures,
      futuresExpiry,
      futuresByExpiry,
      lotSize,
      atmIv,
      ivPercentile,
      expiries,
      defaultExpiry,
      chainsByExpiry,
      priceHistory,
      ivHistory,
      isLive: Boolean(liveFrame),
      source: liveFrame ? 'Live Market Feed' : staticFrame ? 'Verified NSE/BSE Intraday Cache' : 'Verified NSE F&O Archive',
      fetchedAt: Date.now(),
    };
    symbolCache.set(key, result);
    if (root.IWSMLiveSync?.reportUpdate) {
      root.IWSMLiveSync.reportUpdate({
        source: result.source,
        quoteStamp: String(result.asOfSec || result.asOf || result.asOfDay || '').replace('T', ' '),
        live: Boolean(liveFrame),
      });
    }
    return result;
  }

  async function lookupLegMark(symbol, exchange, leg, forceRefresh = false) {
    const snap = await loadSymbolSnapshot(symbol, exchange, forceRefresh);
    if (!snap) return null;
    if (leg.type === 'FUT') {
      const fPx = snap.futuresByExpiry?.[leg.expiry] || snap.futures || snap.spot;
      return { price: fPx, iv: snap.atmIv || 15, spot: snap.spot, spotChangePct: snap.spotChangePct, lotSize: snap.lotSize, asOfDay: snap.asOfDay };
    }
    let rows = snap.chainsByExpiry?.[leg.expiry];
    if (!rows?.length) rows = await loadExpiryChain(snap, leg.expiry);
    const match = (rows || []).find(r => Math.abs(r.strike - leg.strike) < 1e-4);
    const sideObj = leg.type === 'CE' ? match?.ce : match?.pe;
    if (sideObj && sideObj.ltp > 0) {
      return { price: sideObj.ltp, iv: sideObj.iv || snap.atmIv || 15, spot: snap.spot, spotChangePct: snap.spotChangePct, lotSize: snap.lotSize, asOfDay: snap.asOfDay };
    }
    // If expiry already passed or strike not listed in chain, value via intrinsic / BSM cleanly without fabricating fake LTP
    const E = root.IWSMStrategy;
    const dte = dteBetween(snap.asOfDay, leg.expiry);
    if (E && snap.spot > 0) {
      if (dte <= 0) {
        const intr = Math.max(0, leg.type === 'CE' ? snap.spot - leg.strike : leg.strike - snap.spot);
        return { price: Number(intr.toFixed(2)), iv: 0, spot: snap.spot, spotChangePct: snap.spotChangePct, lotSize: snap.lotSize, asOfDay: snap.asOfDay, expired: true };
      }
      const vol = (Number(leg.iv) || snap.atmIv || 15) / 100;
      const theo = E.price(leg.type, snap.spot, leg.strike, dte, vol, 0.065, 0);
      return { price: Number(theo.toFixed(2)), iv: vol * 100, spot: snap.spot, spotChangePct: snap.spotChangePct, lotSize: snap.lotSize, asOfDay: snap.asOfDay, theoretical: true };
    }
    return { price: leg.current ?? leg.entry, iv: leg.iv ?? 15, spot: snap.spot, spotChangePct: snap.spotChangePct, lotSize: snap.lotSize, asOfDay: snap.asOfDay };
  }

  root.IWSMOpstraFeed = {
    todayIST,
    nowISTStamp,
    isoToDDMMYYYY,
    parseUserDate,
    isoToOpstraExpiry,
    isoToBrokerCode,
    brokerCodeToIso,
    formatStampDDMMMYYYY,
    dteBetween,
    detectApiBase,
    tryBackendJson,
    loadInstruments,
    searchInstruments,
    aliasesFor,
    loadSymbolSnapshot,
    loadExpiryChain,
    lookupLegMark,
    computeOptionRowAnalytics,
  };
})(window);
