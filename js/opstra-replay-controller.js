/* IWSM Options Simulator Controller — Exact Opstra calendars, inline strategy cards, multi-timeframe (1m/5m/15m/30m/1D) playback, historical date sync, BSM/Black-76 Greeks & Paper Execution. */
(function (root) {
  'use strict';

  const COMPANY_ALIASES = {
    NIFTY: ['NIFTY 50', 'NIFTY50', 'NSE NIFTY'],
    BANKNIFTY: ['NIFTY BANK', 'BANK NIFTY', 'BANKNIFTY'],
    FINNIFTY: ['NIFTY FIN SERVICE', 'FIN NIFTY', 'FINANCIAL SERVICES'],
    MIDCPNIFTY: ['NIFTY MID SELECT', 'MIDCAP NIFTY', 'MIDCP NIFTY'],
    NIFTYNXT50: ['NIFTY NEXT 50', 'NEXT 50'],
    SENSEX: ['BSE SENSEX', 'SENSEX 30'],
    BANKEX: ['BSE BANKEX'],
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
    CANBK: ['CANARA BANK'],
    FEDERALBNK: ['FEDERAL BANK'],
    IDFCFIRSTB: ['IDFC FIRST BANK'],
    AUBANK: ['AU SMALL FINANCE BANK'],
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
    TATACONSUM: ['TATA CONSUMER'],
    TATAELXSI: ['TATA ELXSI'],
    SUNPHARMA: ['SUN PHARMACEUTICAL', 'SUN PHARMA'],
    DRREDDY: ['DR REDDYS', 'DR REDDY'],
    CIPLA: ['CIPLA LIMITED'],
    DIVISLAB: ['DIVIS LABORATORIES', 'DIVIS LAB'],
    LUPIN: ['LUPIN LIMITED'],
    AUROPHARMA: ['AUROBINDO PHARMA'],
    WIPRO: ['WIPRO LIMITED'],
    HCLTECH: ['HCL TECHNOLOGIES', 'HCL TECH'],
    TECHM: ['TECH MAHINDRA'],
    LTIM: ['LTIMINDTREE', 'MINDTREE'],
    PERSISTENT: ['PERSISTENT SYSTEMS'],
    COFORGE: ['COFORGE LIMITED'],
    MPHASIS: ['MPHASIS LIMITED'],
    ADANIENT: ['ADANI ENTERPRISES'],
    ADANIPORTS: ['ADANI PORTS', 'ADANI PORT'],
    ADANIGREEN: ['ADANI GREEN ENERGY', 'ADANI GREEN'],
    ADANIENSOL: ['ADANI ENERGY SOLUTIONS'],
    ASIANPAINT: ['ASIAN PAINTS'],
    TITAN: ['TITAN COMPANY'],
    ULTRACEMCO: ['ULTRATECH CEMENT', 'ULTRATECH'],
    GRASIM: ['GRASIM INDUSTRIES'],
    AMBUJACEM: ['AMBUJA CEMENTS', 'AMBUJA'],
    SHREECEM: ['SHREE CEMENT'],
    NESTLEIND: ['NESTLE INDIA', 'NESTLE'],
    BRITANNIA: ['BRITANNIA INDUSTRIES'],
    DABUR: ['DABUR INDIA'],
    MARICO: ['MARICO LIMITED'],
    GODREJCP: ['GODREJ CONSUMER'],
    COLPAL: ['COLGATE PALMOLIVE', 'COLGATE'],
    TRENT: ['TRENT LIMITED', 'WESTSIDE'],
    DMART: ['AVENUE SUPERMARTS', 'D MART'],
    ETERNAL: ['ZOMATO', 'ETERNAL LIMITED'],
    PAYTM: ['ONE97 COMMUNICATIONS', 'PAYTM'],
    NAUKRI: ['INFO EDGE', 'NAUKRI'],
    INDIGO: ['INTERGLOBE AVIATION', 'INDIGO AIRLINES'],
    IDEA: ['VODAFONE IDEA', 'VI'],
    NTPC: ['NTPC LIMITED'],
    POWERGRID: ['POWER GRID'],
    ONGC: ['OIL AND NATURAL GAS'],
    COALINDIA: ['COAL INDIA'],
    BPCL: ['BHARAT PETROLEUM'],
    IOC: ['INDIAN OIL'],
    HINDPETRO: ['HINDUSTAN PETROLEUM', 'HPCL'],
    GAIL: ['GAIL INDIA'],
    JSWSTEEL: ['JSW STEEL'],
    HINDALCO: ['HINDALCO INDUSTRIES'],
    VEDL: ['VEDANTA'],
    JINDALSTEL: ['JINDAL STEEL'],
    NMDC: ['NMDC LIMITED'],
    HAL: ['HINDUSTAN AERONAUTICS'],
    BEL: ['BHARAT ELECTRONICS'],
    BHEL: ['BHARAT HEAVY ELECTRICALS'],
    SIEMENS: ['SIEMENS INDIA'],
    ABB: ['ABB INDIA'],
    CUMMINSIND: ['CUMMINS INDIA'],
    EICHERMOT: ['EICHER MOTORS', 'ROYAL ENFIELD'],
    HEROMOTOCO: ['HERO MOTOCORP'],
    TVSMOTOR: ['TVS MOTOR'],
    ASHOKLEY: ['ASHOK LEYLAND'],
    APOLLOHOSP: ['APOLLO HOSPITALS'],
    MAXHEALTH: ['MAX HEALTHCARE'],
    SBILIFE: ['SBI LIFE INSURANCE'],
    HDFCLIFE: ['HDFC LIFE INSURANCE'],
    ICICIPRULI: ['ICICI PRUDENTIAL'],
    ICICIGI: ['ICICI LOMBARD'],
    LICI: ['LIC INDIA', 'LIFE INSURANCE'],
    JIOFIN: ['JIO FINANCIAL'],
    IRCTC: ['INDIAN RAILWAY CATERING'],
    RVNL: ['RAIL VIKAS NIGAM'],
    IRFC: ['INDIAN RAILWAY FINANCE'],
    DLF: ['DLF LIMITED'],
    LODHA: ['MACROTECH DEVELOPERS'],
    GODREJPROP: ['GODREJ PROPERTIES'],
    OBEROIRLTY: ['OBEROI REALTY'],
    PIDILITIND: ['PIDILITE INDUSTRIES', 'FEVICOL'],
    HAVELLS: ['HAVELLS INDIA'],
    VOLTAS: ['VOLTAS LIMITED'],
    DIXON: ['DIXON TECHNOLOGIES'],
    POLYCAB: ['POLYCAB INDIA'],
    CDSL: ['CENTRAL DEPOSITORY'],
    BSE: ['BSE LIMITED'],
    MCX: ['MULTI COMMODITY EXCHANGE'],
    ANGELONE: ['ANGEL ONE'],
    MUTHOOTFIN: ['MUTHOOT FINANCE'],
    CHOLAFIN: ['CHOLAMANDALAM'],
    SHRIRAMFIN: ['SHRIRAM FINANCE'],
    PFC: ['POWER FINANCE CORP'],
    RECLTD: ['REC LIMITED'],
  };

  const MONTH_NAMES_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MONTH_NAMES_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  root.IWSMOpstraReplay = {
    install(host) {
      if (host.dataset.replayMounted) return;
      host.dataset.replayMounted = 'true';

      const M = root.IWSMSimulator;
      const P = root.IWSMPaperExecution;
      const A = root.IWSMPaperAnalysis;
      const E = root.IWSMStrategy;
      const Q = root.IWSMResearch;
      const Store = root.IWSMStudyStore;

      const el = id => host.querySelector('#opstra-' + id);
      const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const numUs = (x, digits = 2) => Number.isFinite(x) ? x.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits }) : '-';
      const numFixed = (x, digits = 2) => Number.isFinite(x) ? x.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '-';
      const trimZero = (x, digits = 2) => {
        if (!Number.isFinite(x)) return '-';
        return Number(x.toFixed(digits)).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits });
      };
      const moneySigned = x => {
        if (x === Infinity || x === -Infinity) return '₹ Undefined';
        if (!Number.isFinite(x)) return '—';
        if (Math.abs(x) < 0.005) return '₹ 0';
        return '₹ ' + (x > 0 ? '+' : '-') + trimZero(Math.abs(x), 2);
      };
      const options = (values, current) => values.map(x => '<option value="' + esc(x) + '" ' + (x === current ? 'selected' : '') + '>' + esc(x) + '</option>').join('');
      const table = (headers, rows, cls = 'opstra-analysis-table') =>
        '<div class="opstra-analysis-wrap"><table class="' + cls + '"><thead><tr>' +
        headers.map(x => '<th scope="col">' + esc(x) + '</th>').join('') +
        '</tr></thead><tbody>' +
        rows.map(row => '<tr>' + row.map(x => '<td>' + x + '</td>').join('') + '</tr>').join('') +
        '</tbody></table></div>';

      let d = null, s = null, bundle = null, db = null, saveQueue = Promise.resolve();
      let generation = 0, timer = null, toastTimer = null, refreshInFlight = false;
      let viewExpiry = '', payoffDate = '', activeTab = 'payoff', basis = 'spot', recording = false, recordedSimName = '', modal = null;
      let chainRows = [], symbols = ['NIFTY'], archiveDates = [], symbolDates = {}, loading = false;
      let availableExpiries = [], expirySyncKey = '', expirySwitchSeq = 0, tfSwitchSeq = 0, manualLoadSeq = 0, switchSeq = 0;
      let historicalExpiries = [], historicalExpKey = '';
      let brokerExpiryDetails = {}, brokerAuth = { connected: false };
      let apiBase = '', apiProbePromise = null;
      let activeTimeframe = 5, preferredIntradayTf = 5;
      let greeksInDecimals = false, greeksInRs = false;
      let chainPageSize = 'all', chainPage = 1;
      let comboOpen = false, comboFilter = '';
      let drawerOpen = false;
      let stratPanelOpen = false, stratOutlook = 'Bullish';
      let activeCalendar = null; // { which: 'start'|'payoff', year, month, mode: 'days'|'months'|'years' }
      let userPinnedHistoricalDate = false;
      const pendingDrawerLegs = new Map();

      const settings = { initialBalance: 1000000, feePerOrder: 20, feeBps: 0, slippage: 0, marginRate: 0.2, rate: 6.5, dividend: 0 };
      const status = el('status');

      function todayIST() {
        return new Date(Date.now() + 19800000).toISOString().slice(0, 10);
      }

      function isoToDDMMYYYY(iso) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
        return m ? m[3] + '-' + m[2] + '-' + m[1] : String(iso || '');
      }

      function parseUserDate(raw) {
        const sVal = String(raw || '').trim();
        let y = 0, mo = 0, da = 0;
        let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(sVal);
        if (m) { y = +m[1]; mo = +m[2]; da = +m[3]; }
        else {
          m = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(sVal);
          if (m) { da = +m[1]; mo = +m[2]; y = +m[3]; }
        }
        if (!y || y < 1970 || y > 2100 || mo < 1 || mo > 12 || da < 1 || da > 31) return '';
        const dt = new Date(Date.UTC(y, mo - 1, da));
        if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== da) return '';
        return String(y).padStart(4, '0') + '-' + String(mo).padStart(2, '0') + '-' + String(da).padStart(2, '0');
      }

      function isoToBrokerCode(iso) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || '';
        const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
        const [y, m, day] = iso.split('-');
        return day + months[Number(m) - 1] + y.slice(2);
      }

      function isoToOpstraExpiry(iso) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || '';
        const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
        const [y, m, day] = iso.split('-');
        return day + months[Number(m) - 1] + y;
      }

      function formatOpstraClock(cursorStr) {
        const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})$/.exec(String(cursorStr || ''));
        if (!m) return String(cursorStr || '').replace('T', ' ');
        const dObj = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        return days[dObj.getUTCDay()] + ' ' + m[3] + '-' + MONTH_NAMES_SHORT[+m[2] - 1] + '-' + m[1] + ' ' + m[4];
      }

      function brokerCodeToIso(code) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(code || '')) return code;
        const m = /^(\d{2})([A-Z]{3})(\d{2,4})$/i.exec(String(code || '').trim());
        if (!m) return '';
        const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
        const idx = months.indexOf(m[2].toUpperCase());
        if (idx < 0) return '';
        const yr = m[3].length === 2 ? '20' + m[3] : m[3];
        return yr + '-' + String(idx + 1).padStart(2, '0') + '-' + m[1];
      }

      function msg(text, persistVisible = false, isError = false) {
        if (!status) return;
        clearTimeout(toastTimer);
        if (!text) {
          status.textContent = '';
          status.classList.remove('is-error');
          status.hidden = true;
          return;
        }
        status.textContent = text;
        status.classList.toggle('is-error', Boolean(isError));
        status.hidden = false;
        if (!persistVisible) {
          toastTimer = setTimeout(() => {
            if (status && status.textContent === text) status.hidden = true;
          }, 4800);
        }
      }

      function pause() {
        clearInterval(timer);
        timer = null;
        const frames = d && s ? P.frames(d, s) : [];
        const playBtn = el('btn-play');
        if (playBtn) {
          playBtn.textContent = frames.length > 1 && s && s.cursor === frames.at(-1) ? '↻ REPLAY' : '▶ PLAY';
          playBtn.setAttribute('aria-pressed', 'false');
        }
      }

      function guard(fn) {
        return async (...args) => {
          try {
            await fn(...args);
          } catch (e) {
            pause();
            msg(e.message || String(e), true, true);
          }
        };
      }

      function serial(customName = '') {
        const label = String(customName || recordedSimName || '').trim() || (s.symbol + ' · ' + formatOpstraClock(s.cursor));
        return { format: 'iwsm-paper-v1', name: label, dataset: M.exportDataset(d), bundle, session: s, savedAt: Date.now() };
      }

      function persist(customName = '') {
        if (!s || !db) return Promise.resolve();
        const raw = serial(customName);
        saveQueue = saveQueue.catch(() => {}).then(() => db.save(raw));
        saveQueue.catch(e => msg(e.message));
        return saveQueue;
      }

      function download(name, text, type = 'application/json') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type }));
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }

      function close() {
        if (modal) {
          modal.close();
          modal.remove();
          modal = null;
        }
      }

      function dialog(title, content, wide = false) {
        pause();
        close();
        modal = document.createElement('dialog');
        modal.className = 'opstra-dialog' + (wide ? ' opstra-dialog-wide' : '');
        modal.innerHTML =
          '<header><h2>' + esc(title) + '</h2><button type="button" class="opstra-modal-x" aria-label="Close ' + esc(title) + '">×</button></header>' +
          '<div class="opstra-dialog-body">' + content + '</div>';
        el('modal-container').append(modal);
        modal.querySelector('header button').onclick = close;
        modal.addEventListener('cancel', () => {
          const old = modal;
          modal = null;
          old.remove();
        });
        modal.showModal();
        return modal;
      }

      function mergeRawPreservingEvents(prevD, prevS, incomingRaw) {
        if (!prevD || !prevS || !prevS.events?.length || !incomingRaw?.contracts?.length) return incomingRaw;
        const incomingSym = String(incomingRaw.contracts[0]?.symbol || '').toUpperCase();
        if (!incomingSym || incomingSym !== prevS.symbol) return incomingRaw;
        const incomingKind = incomingRaw.contracts[0]?.timestamp ? 'intraday' : 'daily';
        if (prevD.kind !== incomingKind) return incomingRaw;

        const heldKeys = new Set();
        for (const ev of prevS.events) {
          if (ev.spec?.expiry && ev.spec?.type) {
            heldKeys.add([ev.spec.expiry, ev.spec.type, ev.spec.type === 'FUT' ? 0 : ev.spec.strike].join('|'));
          }
        }
        if (!heldKeys.size) return incomingRaw;

        const cMap = new Map();
        for (const c of incomingRaw.contracts) {
          const ts = c.timestamp || c.date;
          cMap.set([c.symbol, ts, c.expiry, c.type, c.type === 'FUT' ? 0 : c.strike].join('|'), c);
        }
        const inDates = new Set(incomingRaw.contracts.map(c => String(c.timestamp || c.date || '').slice(0, 10)));
        const eventTimes = new Set(prevS.events.map(ev => ev.at));
        const preserveFullTs = new Set([...eventTimes, prevS.cursor].filter(Boolean));
        for (const c of prevD.contracts) {
          if (c.symbol !== prevS.symbol) continue;
          const ts = c.timestamp || c.date;
          const hk = [c.expiry, c.type, c.type === 'FUT' ? 0 : c.strike].join('|');
          const keepBecauseFullFrame = preserveFullTs.has(ts);
          const keepBecauseHeld = heldKeys.has(hk) && inDates.has(String(ts).slice(0, 10));
          if (!keepBecauseFullFrame && !keepBecauseHeld) continue;
          const fullKey = [c.symbol, ts, c.expiry, c.type, c.type === 'FUT' ? 0 : c.strike].join('|');
          if (!cMap.has(fullKey)) {
            const { stamp, ...cleanRow } = c;
            cMap.set(fullKey, cleanRow);
          }
        }
        const uMap = new Map();
        for (const u of incomingRaw.underlying || []) uMap.set(u.timestamp || u.date, u);
        for (const u of prevD.underlying || []) {
          const ts = u.timestamp || u.date;
          if ((inDates.has(String(ts).slice(0, 10)) || preserveFullTs.has(ts)) && !uMap.has(ts)) uMap.set(ts, u);
        }
        return { ...incomingRaw, contracts: [...cMap.values()], underlying: [...uMap.values()] };
      }

      function rebindSessionIfCompatible(nextD, prevS) {
        if (!prevS || !prevS.events?.length || !nextD.symbols.includes(prevS.symbol)) return null;
        try {
          const avail = [...(nextD.bySymbol.get(prevS.symbol) || [])].sort();
          if (!avail.length) return null;
          const newStart = avail[0].slice(0, 10);
          const newEnd = avail.at(-1).slice(0, 10);
          const frameSet = new Set(avail);
          if (!prevS.events.every(e => frameSet.has(e.at))) return null;
          const targetCursor = frameSet.has(prevS.cursor) ? prevS.cursor : avail.find(t => t >= prevS.cursor) || avail.at(-1);
          const lastEvAt = prevS.events.at(-1)?.at || avail[0];
          const targetFrontier = frameSet.has(prevS.frontier) && prevS.frontier >= targetCursor && prevS.frontier >= lastEvAt
            ? prevS.frontier
            : (targetCursor >= lastEvAt ? targetCursor : avail.at(-1));
          return P.restore(nextD, {
            ...prevS,
            start: newStart,
            end: newEnd,
            cursor: targetCursor,
            frontier: targetFrontier,
            dataSignature: nextD.signature,
          });
        } catch {
          return null;
        }
      }

      function rawHasSubdayBars(raw, sym = '') {
        if (!raw?.contracts?.length || raw.metadata?.resolution === 'daily close') return false;
        const target = String(sym || '').toUpperCase();
        const stamps = new Set();
        for (const c of raw.contracts) {
          if (!c.timestamp) return false;
          if (!target || String(c.symbol || '').toUpperCase() === target) {
            stamps.add(c.timestamp);
            if (stamps.size >= 6) break;
          }
        }
        if (stamps.size < 2) return false;
        const sorted = [...stamps].sort();
        for (let i = 1; i < sorted.length; i++) {
          if (sorted[i].slice(0, 10) === sorted[i - 1].slice(0, 10)) return true;
        }
        return false;
      }

      function hasGenuineSubdayBars(ds = d, sess = s) {
        if (!ds || !sess || ds.kind === 'daily' || ds.metadata?.resolution === 'daily close') return false;
        const fr = P.frames(ds, sess);
        if (fr.length < 2) return false;
        for (let i = 1; i < fr.length; i++) {
          if (fr[i].slice(0, 10) === fr[i - 1].slice(0, 10)) {
            const diffMin = (M.instant(fr[i]) - M.instant(fr[i - 1])) / 60000;
            if (diffMin > 0 && diffMin <= 60) return true;
          }
        }
        return false;
      }

      function pickDefaultLoadedExpiry(loadedExps, cursorStr = '') {
        if (!loadedExps.length) return '';
        const cur = cursorStr || s?.cursor || '';
        const cursorDay = cur.slice(0, 10);
        const isAtClose = cur.endsWith('T15:30');
        const active = loadedExps.find(e => (isAtClose ? e > cursorDay : e >= cursorDay));
        return active || loadedExps[0];
      }

      function adopt(raw, b = null, session = null, preservePositions = false, advanceToLatest = false, targetDayIso = '') {
        const preparedInput = preservePositions && d && s ? mergeRawPreservingEvents(d, s, raw) : raw;
        const next = M.prepareDataset(preparedInput);
        let state = null;
        if (session) {
          state = P.restore(next, session);
        } else if (preservePositions && s && s.symbol === next.symbols[0]) {
          state = rebindSessionIfCompatible(next, s) || P.create(next, settings);
        } else {
          state = P.create(next, settings);
        }
        pause();
        generation++;
        if (s) persist();
        const prevCursor = s?.cursor || '';
        const prevSym = s?.symbol || '';
        d = next;
        s = state;
        bundle = b;
        pendingDrawerLegs.clear();
        if (prevSym && prevSym !== s.symbol) {
          availableExpiries = [];
          expirySyncKey = '';
          historicalExpiries = [];
          historicalExpKey = '';
          chainPage = 1;
        }
        if (d.kind === 'daily' || d.metadata?.resolution === 'daily close' || !hasGenuineSubdayBars(d, s)) {
          activeTimeframe = 1440;
        } else if (activeTimeframe === 1440 && hasGenuineSubdayBars(d, s)) {
          activeTimeframe = preferredIntradayTf || 5;
        }
        if (!preservePositions) {
          viewExpiry = '';
          payoffDate = '';
          basis = 'spot';
          if (el('basis-toggle')) el('basis-toggle').checked = false;
        }

        const allFrames = P.frames(d, s);
        if (!session) {
          if (targetDayIso && allFrames.length) {
            const keepSameCursor = preservePositions && prevCursor && prevCursor.startsWith(targetDayIso) && allFrames.includes(prevCursor);
            const exactDay = allFrames.find(t => t.startsWith(targetDayIso));
            const nextDay = allFrames.find(t => t.slice(0, 10) >= targetDayIso);
            const chosen = keepSameCursor ? prevCursor : (exactDay || nextDay || allFrames.at(-1));
            if (chosen && chosen !== s.cursor) s = P.advance(d, s, chosen);
          } else if (d.kind !== 'daily') {
            if (preservePositions && advanceToLatest && allFrames.length) {
              const latest = allFrames.at(-1);
              if (latest && s.cursor !== latest) s = P.advance(d, s, latest);
            } else if (preservePositions && prevCursor && allFrames.includes(prevCursor)) {
              if (s.cursor !== prevCursor) s = P.advance(d, s, prevCursor);
            } else {
              const countsByDay = {};
              for (const t of allFrames) {
                const dayKey = t.slice(0, 10);
                countsByDay[dayKey] = (countsByDay[dayKey] || 0) + 1;
              }
              const multiFrameDays = Object.keys(countsByDay).sort().filter(dayKey => countsByDay[dayKey] > 1);
              const candidateFrames = multiFrameDays.length ? multiFrameDays.flatMap(dayKey => allFrames.filter(t => t.startsWith(dayKey))) : allFrames;
              const hasDenseChain = t => {
                const sp = d.spots.get(s.symbol + '|' + t);
                if (!Number.isFinite(sp)) return false;
                const opts = (d.byFrame.get(s.symbol + '|' + t) || []).filter(q => q.type !== 'FUT' && q.volume !== 0 && q.lotSize > 0);
                if (opts.length < 12) return false;
                const ceSet = new Set(opts.filter(q => q.type === 'CE').map(q => q.strike));
                const peSet = new Set(opts.filter(q => q.type === 'PE').map(q => q.strike));
                const paired = [...ceSet].filter(k => peSet.has(k)).sort((a, b) => a - b);
                if (paired.length < 7) return false;
                const atmIdx = paired.reduce((best, k, idx) => (Math.abs(k - sp) < Math.abs(paired[best] - sp) ? idx : best), 0);
                return atmIdx >= 3 && atmIdx <= paired.length - 4;
              };
              const at =
                candidateFrames.find(hasDenseChain) ||
                candidateFrames.find(t => Number.isFinite(d.spots.get(s.symbol + '|' + t)) && (d.byFrame.get(s.symbol + '|' + t) || []).some(q => q.type !== 'FUT' && q.volume !== 0 && q.lotSize > 0));
              if (at && at !== s.cursor) s = P.advance(d, s, at);
            }
          }
        }

        // Ensure viewExpiry & payoffDate are aligned cleanly to the new cursor date!
        const frameExps = [...new Set((d.byFrame.get(s.symbol + '|' + s.cursor) || []).filter(q => q.type !== 'FUT').map(q => q.expiry))].sort();
        const loadedExps = frameExps.length ? frameExps : [...new Set(d.contracts.filter(q => q.symbol === s.symbol && q.type !== 'FUT').map(q => q.expiry))].sort();
        if (!viewExpiry || !loadedExps.includes(viewExpiry)) {
          viewExpiry = pickDefaultLoadedExpiry(loadedExps, s.cursor);
        }
        if (!preservePositions || !payoffDate || payoffDate < s.cursor.slice(0, 10)) {
          payoffDate = viewExpiry || '';
        }

        host.dataset.centeredChainKey = '';
        render();
        persist();
        syncAvailableExpiries();
      }

      function restore(raw) {
        const v = Store.validate(raw);
        adopt(v.dataset, v.bundle, v.session);
        msg('Restored simulation at ' + formatOpstraClock(s.cursor));
      }

      function change(next) {
        generation++;
        s = next;
        render();
        persist();
      }

      function resolution() {
        if (bundle) return bundle.intervalMinutes;
        const frames = P.frames(d, s);
        let min = Infinity;
        for (let i = 1; i < frames.length; i++) {
          if (frames[i].slice(0, 10) === frames[i - 1].slice(0, 10)) {
            min = Math.min(min, (M.instant(frames[i]) - M.instant(frames[i - 1])) / 60000);
          }
        }
        return Number.isFinite(min) ? min : 1;
      }

      async function upgradeToMultiDayFor1D(dir = 0) {
        if (!s || !d) return false;
        const exch = fnoExch(), sym = s.symbol, anchorDay = s.cursor.slice(0, 10), now = todayIST();
        const maxExpCap = viewExpiry && viewExpiry >= anchorDay ? (viewExpiry < now ? viewExpiry : now) : now;
        const winStart = dir < 0 ? addCalendarDays(anchorDay, -6) : anchorDay;
        const rawEnd = dir < 0 ? anchorDay : addCalendarDays(anchorDay, 6);
        const winEnd = rawEnd > maxExpCap ? maxExpCap : rawEnd;
        const prevTf = activeTimeframe;

        const hasTargetDirectionDay = ds => {
          const days = [...new Set((ds?.contracts || []).map(c => String(c.timestamp || c.date || '').slice(0, 10)).filter(Boolean))].sort();
          if (days.length < 2) return false;
          if (dir > 0) return days.some(dt => dt > anchorDay);
          if (dir < 0) return days.some(dt => dt < anchorDay);
          return true;
        };

        try {
          const expRes = await brokerApi('expiries?' + new URLSearchParams({ underlying: sym, exch, start: winStart, end: winEnd }));
          const chosenExp = pickPreferredBrokerExpiry(expRes, viewExpiry, anchorDay);
          if (chosenExp) {
            const j = await brokerApi('replay?' + new URLSearchParams({ underlying: sym, exch, expiry: chosenExp, start: winStart, end: winEnd }));
            if (hasTargetDirectionDay(j.dataset)) {
              adopt(j.dataset, null, null, true, false, anchorDay);
              if (dir === 0) activeTimeframe = 1440;
              else if (hasGenuineSubdayBars(d, s) && prevTf < 1440) activeTimeframe = prevTf;
              render();
              return true;
            }
          }
        } catch {}

        if (exch === 'nse_fo') {
          try {
            const win = resolveArchiveWindow(sym, winStart, winEnd);
            if (!win.outOfRange) {
              const q = new URLSearchParams({ mode: 'load', symbol: sym, start: win.start, end: win.end });
              const j = await jsonResponse(await apiFetch('/api/nse-library?' + q));
              const rawDs = j.dataset || j.data || j;
              if (hasTargetDirectionDay(rawDs)) {
                adopt(rawDs, null, null, true, false, anchorDay);
                if (dir === 0) activeTimeframe = 1440;
                else if (hasGenuineSubdayBars(d, s) && prevTf < 1440) activeTimeframe = prevTf;
                render();
                return true;
              }
            }
          } catch {}
        }
        return false;
      }

      let extendInFlight = false;
      async function extendSimulationWindow(dir) {
        if (extendInFlight || !s || !d || !dir) return false;
        const exch = fnoExch(), sym = s.symbol, curDay = s.cursor.slice(0, 10), now = todayIST();
        const capEnd = viewExpiry && viewExpiry >= curDay ? (viewExpiry < now ? viewExpiry : now) : now;
        let nextStart = '', nextEnd = '';
        if (dir > 0) {
          if (curDay >= capEnd) return false;
          nextStart = addCalendarDays(curDay, 1);
          const rawEnd = addCalendarDays(nextStart, 5);
          nextEnd = rawEnd > capEnd ? capEnd : rawEnd;
        } else {
          if (curDay <= '2019-11-01') return false;
          nextEnd = addCalendarDays(curDay, -1);
          nextStart = addCalendarDays(nextEnd, -5);
        }
        if (!nextStart || !nextEnd || nextStart > nextEnd) return false;
        extendInFlight = true;
        const prevTf = activeTimeframe;
        try {
          msg('Loading ' + (dir > 0 ? 'next' : 'previous') + ' sessions for ' + sym + ' (' + isoToDDMMYYYY(nextStart) + ')…', true);
          let chosenCode = viewExpiry && viewExpiry >= nextStart ? isoToBrokerCode(viewExpiry) : '';
          if (!chosenCode) {
            const expRes = await brokerApi('expiries?' + new URLSearchParams({ underlying: sym, exch, start: nextStart, end: nextEnd }));
            chosenCode = pickPreferredBrokerExpiry(expRes, viewExpiry, nextStart);
          }
          if (!chosenCode) return false;
          const j = await brokerApi('replay?' + new URLSearchParams({ underlying: sym, exch, expiry: chosenCode, start: nextStart, end: nextEnd }));
          if (!j?.dataset?.contracts?.length) return false;
          const newDates = [...new Set(j.dataset.contracts.map(c => String(c.timestamp || c.date || '').slice(0, 10)).filter(Boolean))].sort();
          if (!newDates.length || (dir > 0 && newDates.at(-1) <= curDay) || (dir < 0 && newDates[0] >= curDay)) return false;
          const landIso = dir > 0 ? (newDates.find(dt => dt > curDay) || newDates[0]) : (newDates.filter(dt => dt < curDay).at(-1) || newDates.at(-1));
          adopt(j.dataset, null, null, true, false, landIso);
          if (dir < 0) {
            const sameDayFrames = P.frames(d, s).filter(t => t.startsWith(landIso));
            if (sameDayFrames.length) s = P.advance(d, s, sameDayFrames.at(-1));
          }
          if (d.kind !== 'daily' && prevTf < 1440) activeTimeframe = prevTf;
          render();
          msg('');
          return true;
        } catch {
          return false;
        } finally {
          extendInFlight = false;
        }
      }

      async function frameStep(minutes) {
        if (!s || !d) return;
        const dir = Math.sign(minutes), amount = Math.abs(minutes), base = resolution();
        if (amount !== 1440 && (!hasGenuineSubdayBars(d, s) || amount < base)) {
          await setTimeframe(amount, dir);
          return;
        }
        const frames = P.frames(d, s);
        if (amount === 1440) {
          const uniqueDays = [...new Set(frames.map(t => t.slice(0, 10)))];
          if (uniqueDays.length < 2) {
            const loaded = await upgradeToMultiDayFor1D(dir);
            if (loaded) {
              const nextFrames = P.frames(d, s);
              const nextTarget = M.step(d, s, dir, 'day').cursor;
              if (nextTarget !== s.cursor) {
                change(P.advance(d, s, nextTarget));
                if (s.cursor === nextFrames.at(-1)) pause();
              }
              return;
            }
          }
        }
        const target = M.step(d, s, dir, amount === 1440 ? 'day' : amount).cursor;
        if (target === s.cursor) {
          const extended = await extendSimulationWindow(dir);
          if (extended) return;
          pause();
          msg('Reached the ' + (dir < 0 ? 'start' : 'end') + ' of available data for ' + (viewExpiry ? isoToOpstraExpiry(viewExpiry) : s.symbol) + '.');
          return;
        }
        change(P.advance(d, s, target));
        if (s.cursor === frames.at(-1) && s.cursor.slice(0, 10) >= (viewExpiry || todayIST())) pause();
      }

      function addCalendarDays(isoDate, deltaDays) {
        const dt = new Date(isoDate + 'T00:00:00Z');
        dt.setUTCDate(dt.getUTCDate() + deltaDays);
        return dt.toISOString().slice(0, 10);
      }

      function defaultMinuteStartIST(nowIso = todayIST()) {
        const dt = new Date(nowIso + 'T00:00:00Z');
        let tradingBack = 0, calBack = 0;
        while (tradingBack < 1 && calBack < 4) {
          dt.setUTCDate(dt.getUTCDate() - 1);
          calBack++;
          if (dt.getUTCDay() !== 0 && dt.getUTCDay() !== 6) tradingBack++;
        }
        return dt.toISOString().slice(0, 10);
      }

      function friendlyFetchError(err) {
        const raw = String(err?.message || err || '');
        if (/failed to fetch|networkerror|load failed|fetch/i.test(raw)) return 'Market data server could not be reached.';
        return raw || 'Market data request failed.';
      }

      async function probeLocalBackend() {
        if (root.IWSMLiveSync?.probeBackend) {
          const res = await root.IWSMLiveSync.probeBackend(false);
          if (res?.connected) {
            apiBase = res.apiBase || '';
            return apiBase || root.location?.origin || '';
          }
        }
        if (apiBase) return apiBase;
        if (apiProbePromise) return apiProbePromise;
        const h = root.location?.hostname || '';
        const isLocalHost = /^(127\.0\.0\.1|localhost)$/i.test(h);
        if (root.location?.protocol === 'https:' || /\.github\.io$/i.test(h) || (!isLocalHost && root.location?.protocol !== 'file:')) return '';
        const isFile = root.location?.protocol === 'file:';
        const candidates = ['http://127.0.0.1:4174', 'http://localhost:4174'].filter(c => root.location?.origin !== c);
        if (!candidates.length) return '';
        apiProbePromise = Promise.any(
          candidates.map(async candidate => {
            const r = await fetch(candidate + '/api/aliceblue/health', { credentials: isFile ? 'omit' : 'include', signal: AbortSignal.timeout(750) });
            if (r.ok && (r.headers.get('content-type') || '').includes('application/json')) return candidate;
            throw Error('unavailable');
          })
        )
          .then(found => { apiBase = found; return apiBase; })
          .catch(() => '')
          .finally(() => { apiProbePromise = null; });
        return apiProbePromise;
      }

      const STATIC_REPLAY_SYMS = new Set([
        'ADANIGREEN', 'AXISBANK', 'BAJFINANCE', 'BANKNIFTY', 'FINNIFTY',
        'HDFCBANK', 'ICICIBANK', 'IDEA', 'INFY', 'LT', 'MIDCPNIFTY',
        'NIFTY', 'NIFTYNXT50', 'RELIANCE', 'SBIN', 'SENSEX', 'TCS',
      ]);
      const STATIC_SNAP_SYMS = new Set(['ADANIGREEN', 'BANKNIFTY', 'NIFTY', 'RELIANCE']);

      const CACHE_VER = '20270102-v2';
      let staticInstCache = null;
      let staticExpCache = null;
      let universalFnoPromise = null;
      let history5yIndexPromise = null;
      let history5yIndexData = null;
      const history5yMonthCache = new Map();
      const staticReplayCache = new Map();

      async function load5yHistoryIndex() {
        if (history5yIndexData) return history5yIndexData;
        if (history5yIndexPromise) return history5yIndexPromise;
        if (root.location?.protocol === 'file:') return null;
        history5yIndexPromise = fetch('assets/market-cache/history-5y/index.json?v=' + CACHE_VER)
          .then(r => (r.ok ? r.json() : null))
          .then(j => { history5yIndexData = j; return j; })
          .catch(() => null)
          .finally(() => { history5yIndexPromise = null; });
        return history5yIndexPromise;
      }

      async function load5yHistoryMonth(sym, ym) {
        const key = sym + '|' + ym;
        if (history5yMonthCache.has(key)) return history5yMonthCache.get(key);
        if (root.location?.protocol === 'file:') return null;
        try {
          const r = await fetch('assets/market-cache/history-5y/' + encodeURIComponent(sym) + '/' + encodeURIComponent(ym) + '.json?v=' + CACHE_VER);
          if (!r.ok) { history5yMonthCache.set(key, null); return null; }
          const j = await r.json();
          history5yMonthCache.set(key, j);
          return j;
        } catch {
          return null;
        }
      }

      function unpack5yMonthsDataset(monthChunks, sym, reqExpIso = '', reqStart = '', reqEnd = '') {
        const typeNames = ['CE', 'PE', 'FUT'];
        const contracts = [];
        const underlying = [];
        const seenU = new Set();
        let exch = sym === 'SENSEX' ? 'bse_fo' : 'nse_fo';
        for (const chunk of monthChunks) {
          if (!chunk || !Array.isArray(chunk.d)) continue;
          if (chunk.x) exch = chunk.x;
          const dates = chunk.d, exps = chunk.e || [], lots = chunk.l || [];
          const uMap = new Map(chunk.u || []);
          const dayRowsMap = new Map();
          for (const row of chunk.c || []) {
            const dIdx = row[0], dt = dates[dIdx];
            if (!dt) continue;
            if (reqStart && dt < reqStart) continue;
            if (reqEnd && dt > reqEnd) continue;
            let arr = dayRowsMap.get(dIdx);
            if (!arr) { arr = []; dayRowsMap.set(dIdx, arr); }
            arr.push(row);
          }
          for (const [dIdx, rows] of [...dayRowsMap.entries()].sort((a, b) => a[0] - b[0])) {
            const dt = dates[dIdx], lotVal = lots[dIdx] || 1;
            const futExps = rows.filter(r => r[2] === 2 && exps[r[1]] >= dt).map(r => exps[r[1]]).sort();
            const frontFut = futExps[0] || '';
            let addedOpt = false;
            const dayOut = [];
            for (const [, eIdx, tc, strike, close, oi, vol] of rows) {
              const expIso = exps[eIdx];
              if (!expIso) continue;
              const typ = typeNames[tc] || 'CE';
              if (reqExpIso && typ !== 'FUT' && expIso !== reqExpIso) continue;
              if (reqExpIso && typ === 'FUT' && expIso.slice(0, 7) !== reqExpIso.slice(0, 7) && expIso !== frontFut) continue;
              if (typ !== 'FUT') addedOpt = true;
              dayOut.push({
                timestamp: dt + 'T15:30',
                symbol: sym,
                expiry: expIso,
                type: typ,
                strike: typ === 'FUT' ? 0 : strike,
                close,
                lotSize: lotVal,
                oi: oi > 0 ? oi : null,
                volume: vol > 0 ? vol : null,
              });
            }
            if (!addedOpt) continue;
            contracts.push(...dayOut);
            const sp = uMap.get(dIdx);
            if (sp > 0 && !seenU.has(dt)) {
              seenU.add(dt);
              underlying.push({ timestamp: dt + 'T15:30', symbol: sym, close: sp });
            }
          }
        }
        if (!contracts.some(c => c.type !== 'FUT')) return null;
        const firstDt = contracts[0].timestamp.slice(0, 10);
        const lastDt = contracts.at(-1).timestamp.slice(0, 10);
        return {
          dataset: {
            source: 'Verified 5-Year NSE/BSE Historical Archive (' + sym + ')',
            contracts,
            underlying,
            metadata: {
              exchange: exch,
              dataSourceStatus: 'HISTORICAL',
              resolution: 'daily close',
              modelled: false,
              synthetic: false,
              quoteTiming: 'Official NSE/BSE daily derivative close (15:30 IST)',
            },
          },
          asOf: lastDt,
          notice: 'Loaded verified 5-year historical archive for ' + sym + ' (' + isoToDDMMYYYY(firstDt) + ' to ' + isoToDDMMYYYY(lastDt) + ').',
        };
      }

      async function loadUniversalFnoBundle() {
        if (root.IWSMFnoArchiveBundle) return root.IWSMFnoArchiveBundle;
        if (universalFnoPromise) return universalFnoPromise;
        universalFnoPromise = (async () => {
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
        })().finally(() => { universalFnoPromise = null; });
        return universalFnoPromise;
      }

      function unpackUniversalFnoDataset(bundleObj, sym, reqExp = '', reqStart = '', reqEnd = '') {
        const entry = bundleObj?.symbols?.[sym] || (sym === 'TATAMOTORS' ? bundleObj?.symbols?.TMPV : null);
        const dates = bundleObj?.dates || [];
        if (!entry || !dates.length) return null;
        const typeNames = ['CE', 'PE', 'FUT'];
        const reqExpIso = reqExp ? brokerCodeToIso(reqExp) : '';

        const buildFiltered = (useExpFilter, useDateFilter) => {
          const out = [];
          const dSet = new Set();
          for (const [dIdx, eIdx, tCode, strike, close, oi, vol] of entry.c || []) {
            const dt = dates[dIdx];
            const expIso = entry.e[eIdx];
            const typ = typeNames[tCode] || 'CE';
            if (!dt || !expIso) continue;
            if (useDateFilter) {
              if (reqStart && dt < reqStart) continue;
              if (reqEnd && dt > reqEnd) continue;
            }
            if (useExpFilter && reqExpIso && typ !== 'FUT' && expIso !== reqExpIso) continue;
            dSet.add(dt);
            out.push({
              timestamp: dt + 'T15:30',
              symbol: sym,
              expiry: expIso,
              type: typ,
              strike: typ === 'FUT' ? 0 : strike,
              close,
              lotSize: entry.l,
              oi,
              volume: vol > 0 ? vol : null,
            });
          }
          return { out, dSet };
        };

        let { out: contracts, dSet } = buildFiltered(Boolean(reqExpIso), Boolean(reqStart || reqEnd));
        if (!contracts.some(c => c.type !== 'FUT') && (reqStart || reqEnd)) {
          ({ out: contracts, dSet } = buildFiltered(Boolean(reqExpIso), false));
        }
        if (!contracts.some(c => c.type !== 'FUT') && reqExpIso) {
          ({ out: contracts, dSet } = buildFiltered(false, false));
        }
        if (!contracts.some(c => c.type !== 'FUT')) return null;
        const underlying = (entry.u || [])
          .filter(([dIdx, close]) => dates[dIdx] && dSet.has(dates[dIdx]) && close > 0)
          .map(([dIdx, close]) => ({
            timestamp: dates[dIdx] + 'T15:30',
            symbol: sym,
            close,
          }));
        const firstDt = contracts[0].timestamp.slice(0, 10);
        const lastDt = contracts.at(-1).timestamp.slice(0, 10);
        return {
          dataset: {
            source: 'Verified NSE Historical Option Chain (' + sym + ')',
            contracts,
            underlying,
            metadata: {
              exchange: 'nse_fo',
              resolution: 'daily close',
              modelled: false,
              synthetic: false,
              quoteTiming: 'Official NSE daily derivative close (15:30 IST)',
            },
          },
          notice: 'Loaded verified NSE option chain for ' + sym + ' (' + isoToDDMMYYYY(firstDt) + ' to ' + isoToDDMMYYYY(lastDt) + ').',
        };
      }

      function clientIstMarketStatus() {
        const nowIst = new Date(Date.now() + 19800000);
        const dateIST = nowIst.toISOString().slice(0, 10);
        const timeIST = nowIst.toISOString().slice(11, 16);
        const day = nowIst.getUTCDay();
        const isWeekend = day === 0 || day === 6;
        const mins = nowIst.getUTCHours() * 60 + nowIst.getUTCMinutes();
        const isOpen = !isWeekend && mins >= 555 && mins <= 930;
        return { status: isOpen ? 'open' : 'closed', isOpen, dateIST, timeIST, reason: isOpen ? 'Regular F&O Session' : isWeekend ? 'Weekend' : 'Post-Market' };
      }

      function jsonSynthResponse(obj, code = 200) {
        return new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json' } });
      }

      async function staticGithubPagesFetch(urlPath) {
        const parsed = new URL(urlPath, 'https://iwsm.local');
        const p = parsed.pathname;
        const q = parsed.searchParams;
        const mkt = clientIstMarketStatus();

        if (p === '/api/aliceblue/health') return jsonSynthResponse({ service: 'iwsm-market-data', ready: true, provider: 'cdn-cache', marketStatus: mkt });
        if (p === '/api/aliceblue/auth/status') return jsonSynthResponse({ connected: true, verified: true, marketStatus: mkt });
        if (p === '/api/aliceblue/market-status') {
          const sym = (q.get('underlying') || '').toUpperCase();
          const exch = (q.get('exch') || '').toLowerCase();
          const idx5y = await load5yHistoryIndex();
          const sym5y = sym ? idx5y?.symbols?.[sym] : null;
          const covSyms = sym5y && (!exch || sym5y.exchange === exch)
            ? [{ symbol: sym, exchange: sym5y.exchange, earliestDate: sym5y.earliestDate, latestDate: sym5y.latestDate }]
            : [];
          return jsonSynthResponse({
            marketStatus: mkt,
            snapshotCoverage: { hasSnapshots: false },
            parquetCoverage: { symbols: covSyms },
          });
        }
        if (p === '/api/aliceblue/instruments') {
          if (!staticInstCache) {
            const r = await fetch('assets/market-cache/instruments.json?v=' + CACHE_VER);
            if (!r.ok) return jsonSynthResponse({ detail: 'Static instrument catalog unavailable' }, 404);
            staticInstCache = await r.json();
          }
          return jsonSynthResponse(staticInstCache);
        }

        if (p === '/api/aliceblue/expiries-history') {
          const sym = (q.get('underlying') || 'NIFTY').toUpperCase();
          const exch = (q.get('exch') || 'nse_fo').toLowerCase();
          const idx5y = await load5yHistoryIndex();
          const sym5y = idx5y?.symbols?.[sym];
          if (sym5y && (!exch || sym5y.exchange === exch)) {
            const ordered = (sym5y.expiries || []).map(([iso, firstDate, lastDate]) => ({
              iso,
              code: isoToBrokerCode(iso),
              firstDate,
              lastDate,
              hasMinute: false,
            }));
            return jsonSynthResponse({
              symbol: sym,
              exchange: sym5y.exchange,
              asOf: mkt.dateIST,
              earliestDate: sym5y.earliestDate,
              latestDate: sym5y.latestDate,
              tradingDays: sym5y.tradingDays || 0,
              hasMinuteArchive: false,
              totalExpiries: ordered.length,
              pastExpiryCount: ordered.filter(x => x.iso < mkt.dateIST).length,
              expiries: ordered,
            });
          }
          return jsonSynthResponse({ symbol: sym, exchange: exch, asOf: mkt.dateIST, earliestDate: null, latestDate: null, tradingDays: 0, totalExpiries: 0, pastExpiryCount: 0, expiries: [] });
        }

        if (p === '/api/aliceblue/expiries') {
          const sym = (q.get('underlying') || 'NIFTY').toUpperCase();
          const exch = (q.get('exch') || 'nse_fo').toLowerCase();
          const start = q.get('start') || '';
          const end = q.get('end') || '';
          const isDefaultRecent1m = STATIC_REPLAY_SYMS.has(sym) && (
            !start ||
            end >= mkt.dateIST ||
            start >= defaultMinuteStartIST(mkt.dateIST)
          );

          // 0. Check 5-year static historical archive first whenever requesting an older historical date
          if (start && start < mkt.dateIST && !isDefaultRecent1m) {
            const idx5y = await load5yHistoryIndex();
            const sym5y = idx5y?.symbols?.[sym];
            if (sym5y && sym5y.exchange === exch && start >= sym5y.earliestDate && start <= sym5y.latestDate) {
              const effEnd = end && end >= start ? end : addCalendarDays(start, 6);
              const ymSet = [...new Set([start.slice(0, 7), effEnd.slice(0, 7)])].filter(m => sym5y.months.includes(m));
              if (!ymSet.length) {
                const nearestM = sym5y.months.find(m => m >= start.slice(0, 7)) || sym5y.months.at(-1);
                if (nearestM) ymSet.push(nearestM);
              }
              const chunks = (await Promise.all(ymSet.map(ym => load5yHistoryMonth(sym, ym)))).filter(Boolean);
              const expSet = new Set();
              let matchDay = '';
              for (const ch of chunks) {
                const dts = ch.d || [];
                const hitDates = dts.filter(dt => dt >= start && dt <= effEnd);
                const chosenDates = hitDates.length ? hitDates.slice(0, 5) : dts.filter(dt => dt <= effEnd).slice(-2);
                for (const dt of chosenDates) {
                  if (!matchDay) matchDay = dt;
                  const di = dts.indexOf(dt);
                  for (const row of ch.c || []) {
                    if (row[0] === di && row[2] !== 2) {
                      const eIso = ch.e[row[1]];
                      if (eIso && eIso >= start) expSet.add(eIso);
                    }
                  }
                }
              }
              if (expSet.size) {
                const sortedIsos = [...expSet].sort();
                const codes = sortedIsos.map(isoToBrokerCode);
                const refD = matchDay || start;
                return jsonSynthResponse({
                  expiries: codes,
                  minuteExpiries: [],
                  historicalOnly: true,
                  parquetMinuteAvailable: false,
                  expiryDetails: sortedIsos.map((iso, idx) => ({
                    expiry: codes[idx],
                    iso,
                    cycle: 'monthly',
                    dte: Math.max(0, Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(refD + 'T00:00:00Z')) / 86400000)),
                  })),
                  marketStatus: mkt,
                  source: 'Verified 5-Year Historical Archive (' + sym + ')',
                });
              }
            }
          }

          // 1. BSE SENSEX static 1-min cache
          if (exch === 'bse_fo' && sym === 'SENSEX' && root.location?.protocol !== 'file:') {
            try {
              const r = await fetch('assets/market-cache/replay-SENSEX.json?v=' + CACHE_VER);
              if (r.ok) {
                const sd = await r.json();
                const isos = [...new Set((sd.dataset?.contracts || []).filter(c => c.type !== 'FUT').map(c => c.expiry))].sort();
                if (isos.length) {
                  const codes = isos.map(isoToBrokerCode);
                  return jsonSynthResponse({ expiries: codes, minuteExpiries: codes, parquetMinuteAvailable: true, expiryDetails: isos.map((iso, i) => ({ expiry: codes[i], iso, cycle: 'weekly', dte: 0 })), marketStatus: mkt });
                }
              }
            } catch {}
          }

          // 2. Historical Start Date (< todayIST): return exact historical expiries traded on `start`!
          if (start && start < mkt.dateIST && !isDefaultRecent1m) {
            const fnoBundle = await loadUniversalFnoBundle();
            const bSym = fnoBundle?.symbols?.[sym] || (sym === 'TATAMOTORS' ? fnoBundle?.symbols?.TMPV : null);
            const bDates = fnoBundle?.dates || [];
            if (bSym && bDates.length) {
              const matchDay = bDates.find(dt => dt >= start) || bDates.at(-1);
              if (matchDay && (!end || matchDay <= end || start >= bDates[0])) {
                const dIdx = bDates.indexOf(matchDay);
                const dayExpIsos = [...new Set(
                  (bSym.c || [])
                    .filter(row => row[0] === dIdx && row[2] !== 2)
                    .map(row => bSym.e[row[1]])
                    .filter(expIso => expIso && expIso >= matchDay)
                )].sort();
                if (dayExpIsos.length) {
                  const codes = dayExpIsos.map(isoToBrokerCode);
                  return jsonSynthResponse({
                    expiries: codes,
                    minuteExpiries: [],
                    historicalOnly: true,
                    parquetMinuteAvailable: false,
                    expiryDetails: dayExpIsos.map((iso, idx) => ({ expiry: codes[idx], iso, cycle: 'monthly', dte: Math.max(0, Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(matchDay + 'T00:00:00Z')) / 86400000)) })),
                    marketStatus: mkt,
                    source: 'Verified NSE Historical Archive',
                  });
                }
              }
            }
            // Fallback to embedded NIFTY Oct 2026 historical sample (2026-10-09..2026-10-19)
            const hist = root.IWSMNSEHistory;
            if (hist && sym === 'NIFTY') {
              const hDates = [...new Set((hist.underlying || []).map(u => String(u.timestamp || u.date || '').slice(0, 10)).filter(Boolean))].sort();
              if (hDates.length && start >= hDates[0] && start <= hDates.at(-1)) {
                const hExps = [...new Set((hist.contracts || []).filter(c => c.type !== 'FUT' && c.expiry >= start).map(c => c.expiry))].sort();
                if (hExps.length) {
                  const codes = hExps.map(isoToBrokerCode);
                  return jsonSynthResponse({ expiries: codes, minuteExpiries: [], historicalOnly: true, parquetMinuteAvailable: false, expiryDetails: hExps.map((iso, i) => ({ expiry: codes[i], iso, cycle: 'weekly', dte: 0 })), marketStatus: mkt });
                }
              }
            }
          }

          // 3. Current / Recent expiries from expiries.json or fno-all-archive.json
          if (!staticExpCache) {
            const r = await fetch('assets/market-cache/expiries.json?v=' + CACHE_VER);
            staticExpCache = r.ok ? await r.json() : {};
          }
          const hit = staticExpCache[exch + '|' + sym];
          if (hit && hit.expiries?.length) {
            const details = Array.isArray(hit.expiryDetails) ? hit.expiryDetails : [];
            const liveDetails = !start && details.length ? details.filter(item => !item.iso || item.iso >= mkt.dateIST) : details;
            const useDetails = liveDetails.length ? liveDetails : details;
            const useExps = useDetails.length ? useDetails.map(item => item.expiry) : hit.expiries;
            const hasStatic1m = STATIC_REPLAY_SYMS.has(sym) && useExps.length > 0;
            return jsonSynthResponse({
              ...hit,
              expiries: useExps,
              expiryDetails: useDetails,
              minuteExpiries: hasStatic1m ? [useExps[0]] : (hit.minuteExpiries || []),
              parquetMinuteAvailable: hasStatic1m || Boolean(hit.parquetMinuteAvailable),
              marketStatus: mkt,
            });
          }
          const fnoBundle = await loadUniversalFnoBundle();
          const bSym = fnoBundle?.symbols?.[sym];
          if (bSym?.e?.length) {
            const activeIsos = bSym.e.filter(iso => iso >= (start || mkt.dateIST));
            const useIsos = activeIsos.length ? activeIsos : bSym.e.slice(-2);
            const expCodes = useIsos.map(isoToBrokerCode);
            return jsonSynthResponse({
              expiries: expCodes,
              expiryDetails: useIsos.map((iso, idx) => ({ expiry: expCodes[idx], iso, cycle: 'monthly', dte: Math.max(0, Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(mkt.dateIST + 'T00:00:00Z')) / 86400000)) })),
              marketStatus: mkt,
              source: 'Verified NSE F&O Archive',
            });
          }
          return jsonSynthResponse({ expiries: [], expiryDetails: [], marketStatus: mkt });
        }

        if (p === '/api/aliceblue/replay' || p === '/api/aliceblue/snapshot') {
          const sym = (q.get('underlying') || 'NIFTY').toUpperCase();
          const reqExp = (q.get('expiry') || '').toUpperCase();
          const reqExpIso = brokerCodeToIso(reqExp);
          const reqStart = q.get('start') || '';
          const reqEnd = q.get('end') || '';
          const isSnap = p === '/api/aliceblue/snapshot';
          const cacheKey = (isSnap ? 'snap:' : 'replay:') + sym + ':' + (reqExpIso || '') + ':' + reqStart + ':' + reqEnd;

          if (!staticReplayCache.has(cacheKey) && root.location?.protocol !== 'file:') {
            const urls = [];
            if (isSnap) {
              if (STATIC_SNAP_SYMS.has(sym)) urls.push('assets/market-cache/snapshot-' + encodeURIComponent(sym) + '.json?v=' + CACHE_VER);
              if (STATIC_REPLAY_SYMS.has(sym)) urls.push('assets/market-cache/replay-' + encodeURIComponent(sym) + '.json?v=' + CACHE_VER);
            } else {
              if (sym === 'NIFTY' && (reqExp === '17NOV26' || reqExpIso === '2026-11-17' || reqStart === '2026-11-17')) {
                urls.push('assets/market-cache/replay-NIFTY-17NOV26.json?v=' + CACHE_VER);
              }
              if (STATIC_REPLAY_SYMS.has(sym)) urls.push('assets/market-cache/replay-' + encodeURIComponent(sym) + '.json?v=' + CACHE_VER);
            }
            for (const u of urls) {
              try {
                const r = await fetch(u);
                if (!r.ok) continue;
                const candidate = await r.json();
                const cRows = candidate?.dataset?.contracts || [];
                const uniqueTs = new Set(cRows.map(c => c.timestamp || c.date).filter(Boolean));
                if (!isSnap && (candidate?.dataset?.metadata?.singleSnapshot || uniqueTs.size < 2)) continue;
                // Must match requested expiry when specified
                if (reqExpIso && !cRows.some(c => c.type !== 'FUT' && c.expiry === reqExpIso)) continue;
                // CRITICAL FIX: Must actually cover reqStart if reqStart is a historical date earlier than replay dates!
                const cDates = [...new Set(cRows.map(c => String(c.timestamp || c.date || '').slice(0, 10)).filter(Boolean))].sort();
                if (reqStart && cDates.length) {
                  const isDefaultRecentWindow = reqEnd === mkt.dateIST && reqStart === defaultMinuteStartIST(mkt.dateIST);
                  if (!isDefaultRecentWindow && (reqStart < cDates[0] || reqStart > cDates.at(-1))) {
                    continue;
                  }
                }
                staticReplayCache.set(cacheKey, candidate);
                break;
              } catch {}
            }
          }
          if (staticReplayCache.has(cacheKey)) return jsonSynthResponse(staticReplayCache.get(cacheKey));

          // Check 5-year chunked historical archive (2021-10 .. 2026-12) for any historical start or expired contract!
          if (!isSnap && (reqStart || (reqExpIso && reqExpIso < mkt.dateIST))) {
            const idx5y = await load5yHistoryIndex();
            const sym5y = idx5y?.symbols?.[sym];
            if (sym5y) {
              const effStart = reqStart || addCalendarDays(reqExpIso, -6);
              const effEnd = reqEnd || (reqExpIso && reqExpIso >= effStart ? reqExpIso : addCalendarDays(effStart, 6));
              if (effStart <= sym5y.latestDate && effEnd >= sym5y.earliestDate) {
                const ymCand = [...new Set([
                  addCalendarDays(effStart, -4).slice(0, 7),
                  effStart.slice(0, 7),
                  effEnd.slice(0, 7),
                ])].filter(m => sym5y.months.includes(m));
                const chunks = (await Promise.all(ymCand.map(ym => load5yHistoryMonth(sym, ym)))).filter(Boolean);
                let unpacked5y = unpack5yMonthsDataset(chunks, sym, reqExpIso, effStart, effEnd);
                if (!unpacked5y) {
                  // Weekend/holiday tolerance: expand +/-5 calendar days inside the same chunks
                  const loPad = addCalendarDays(effStart, -5);
                  const hiPad = reqExpIso ? (addCalendarDays(effEnd, 5) > reqExpIso ? reqExpIso : addCalendarDays(effEnd, 5)) : addCalendarDays(effEnd, 5);
                  unpacked5y = unpack5yMonthsDataset(chunks, sym, reqExpIso, loPad, hiPad);
                }
                if (unpacked5y) {
                  staticReplayCache.set(cacheKey, unpacked5y);
                  return jsonSynthResponse(unpacked5y);
                }
              }
            }
          }

          // Check embedded NIFTY Oct 2026 historical sample (2026-10-09..2026-10-19)
          const hist = root.IWSMNSEHistory;
          if (hist && sym === 'NIFTY' && reqStart) {
            const hDates = [...new Set((hist.underlying || []).map(u => String(u.timestamp || u.date || '').slice(0, 10)).filter(Boolean))].sort();
            if (hDates.length && reqStart >= hDates[0] && reqStart <= hDates.at(-1)) {
              return jsonSynthResponse({
                dataset: {
                  source: hist.source || 'Verified NSE Historical Option Chain',
                  metadata: { ...(hist.metadata || {}), exchange: 'nse_fo', resolution: 'daily close' },
                  underlying: hist.underlying,
                  contracts: hist.contracts,
                },
              });
            }
          }

          // Fall back to universal recent archive ONLY if requested date falls inside its date window (never snap 2021-2025 dates forward to Dec 2026!)
          const fnoBundle = await loadUniversalFnoBundle();
          const bDatesAll = fnoBundle?.dates || [];
          const allowBundle = !reqStart || !bDatesAll.length || (reqStart >= addCalendarDays(bDatesAll[0], -7) && reqStart <= addCalendarDays(bDatesAll.at(-1), 7));
          if (allowBundle) {
            const unpacked = unpackUniversalFnoDataset(fnoBundle, sym, reqExp, reqStart, reqEnd);
            if (unpacked) return jsonSynthResponse(unpacked);
          }

          return jsonSynthResponse({ detail: 'No option-chain data available for ' + sym + (reqStart ? ' on ' + isoToDDMMYYYY(reqStart) : '') + '.' }, 404);
        }

        if (p === '/api/nse-library') {
          const mode = q.get('mode') || 'catalog';
          const reqSym = (q.get('symbol') || 'NIFTY').toUpperCase();
          const fnoBundle = await loadUniversalFnoBundle();
          const idx5y = await load5yHistoryIndex();
          if (mode === 'catalog') {
            const symSet = new Set(Object.keys(fnoBundle?.symbols || {}));
            const sd = {};
            const allDatesSet = new Set(fnoBundle?.dates || []);
            for (const k of symSet) sd[k] = (fnoBundle?.dates || []).slice();
            if (idx5y?.symbols) {
              for (const [k, info] of Object.entries(idx5y.symbols)) {
                if (info.exchange === 'bse_fo') continue;
                symSet.add(k);
                const expDays = [];
                for (const [iso, fd, ld] of info.expiries || []) {
                  if (fd) { expDays.push(fd); allDatesSet.add(fd); }
                  if (ld) { expDays.push(ld); allDatesSet.add(ld); }
                  if (iso && iso <= mkt.dateIST) { expDays.push(iso); allDatesSet.add(iso); }
                }
                sd[k] = [...new Set([...(sd[k] || []), ...expDays])].sort();
              }
            }
            const syms = [...symSet].sort();
            return jsonSynthResponse({ success: true, symbols: syms, dates: [...allDatesSet].sort(), symbolDates: sd });
          }
          if (mode === 'load' || mode === 'window') {
            const reqS = q.get('start') || '', reqE = q.get('end') || '';
            const sym5y = idx5y?.symbols?.[reqSym];
            if (sym5y && reqS && reqS >= sym5y.earliestDate && reqS <= sym5y.latestDate) {
              const effE = reqE && reqE >= reqS ? reqE : addCalendarDays(reqS, 14);
              const ymSet = [...new Set([reqS.slice(0, 7), effE.slice(0, 7)])].filter(m => sym5y.months.includes(m));
              const chunks = (await Promise.all(ymSet.map(ym => load5yHistoryMonth(reqSym, ym)))).filter(Boolean);
              const unpacked5y = unpack5yMonthsDataset(chunks, reqSym, '', reqS, effE);
              if (unpacked5y) return jsonSynthResponse({ success: true, ...unpacked5y });
            }
            const unpacked = unpackUniversalFnoDataset(fnoBundle, reqSym, '', reqS, reqE);
            if (unpacked) return jsonSynthResponse({ success: true, ...unpacked });
            const hist = root.IWSMNSEHistory;
            if (hist && reqSym === 'NIFTY') {
              return jsonSynthResponse({
                success: true,
                dataset: {
                  source: hist.source || 'Verified NSE Historical Option Chain',
                  metadata: { ...(hist.metadata || {}), exchange: 'nse_fo' },
                  underlying: hist.underlying,
                  contracts: hist.contracts,
                },
              });
            }
          }
        }
        return jsonSynthResponse({ detail: 'Endpoint requires local preview server.' }, 404);
      }

      async function apiFetch(urlPath, initOpts = {}) {
        const isFile = root.location?.protocol === 'file:';
        const isHttpsPage = root.location?.protocol === 'https:';
        const isGithubPages = /\.github\.io$/i.test(root.location?.hostname || '');
        const customSyncBase = root.IWSMLiveSync?.getApiBase?.() || '';
        if (customSyncBase && !apiBase) apiBase = customSyncBase;
        if ((isFile || isGithubPages) && !apiBase) await probeLocalBackend();
        if (isGithubPages && !apiBase && !(root.IWSMLiveSync?.hasLiveBackend?.())) return await staticGithubPagesFetch(urlPath);
        const buildOpts = base => ({
          credentials: isFile || (isHttpsPage && base) ? 'omit' : base ? 'include' : 'same-origin',
          signal: AbortSignal.timeout(120000),
          ...initOpts,
        });
        try {
          if (!isFile || apiBase) {
            const r = await fetch((apiBase || '') + urlPath, buildOpts(apiBase));
            if (!apiBase && (r.status === 404 || r.status === 405 || !(r.headers.get('content-type') || '').includes('application/json'))) {
              const discovered = await probeLocalBackend();
              if (discovered) return await fetch(discovered + urlPath, buildOpts(discovered));
              if (!initOpts.method || initOpts.method === 'GET') {
                const fallbackRes = await staticGithubPagesFetch(urlPath);
                if (fallbackRes.ok) return fallbackRes;
              }
            }
            return r;
          }
        } catch (err) {
          if (!apiBase) {
            const discovered = await probeLocalBackend();
            if (discovered) {
              try { return await fetch(discovered + urlPath, buildOpts(discovered)); } catch {}
            }
          }
          if (!initOpts.method || initOpts.method === 'GET') {
            const fallbackRes = await staticGithubPagesFetch(urlPath);
            if (fallbackRes.ok) return fallbackRes;
          }
          throw Error(friendlyFetchError(err));
        }
        if (!initOpts.method || initOpts.method === 'GET') {
          const fallbackRes = await staticGithubPagesFetch(urlPath);
          if (fallbackRes.ok) return fallbackRes;
        }
        throw Error('Market data server could not be reached.');
      }

      async function jsonResponse(r) {
        if (!(r.headers.get('content-type') || '').includes('application/json')) throw Error('Market data service unavailable.');
        const j = await r.json();
        if (!r.ok || j.success === false) throw Error(j.error || j.detail || 'Data could not be loaded.');
        return j;
      }

      async function brokerApi(path, initOpts = {}) {
        const r = await apiFetch('/api/aliceblue/' + path, initOpts);
        if (!(r.headers.get('content-type') || '').includes('application/json')) throw Error('Market data service unavailable.');
        const j = await r.json();
        if (!r.ok) throw Error(j.detail || 'Market data unavailable');
        return j;
      }

      async function refreshBrokerAuthStatus() {
        try {
          const j = await brokerApi('auth/status');
          brokerAuth = j || { connected: false };
          return brokerAuth;
        } catch {
          return brokerAuth;
        }
      }

      function fnoExch(raw = d?.metadata?.exchange) {
        const x = String(raw || '').toLowerCase();
        return x === 'bse_fo' || x === 'bse' || x === 'bfo' ? 'bse_fo' : 'nse_fo';
      }

      function resolveArchiveWindow(symbol, preferredStart = '', preferredEnd = '') {
        const sym = String(symbol || 'NIFTY').trim().toUpperCase();
        const avail = (Array.isArray(symbolDates[sym]) && symbolDates[sym].length ? symbolDates[sym] : archiveDates) || [];
        const now = todayIST();
        if (!avail.length) {
          if (preferredStart && preferredEnd && preferredStart <= preferredEnd && (Date.parse(preferredEnd) - Date.parse(preferredStart)) / 86400000 <= 30) {
            return { start: preferredStart, end: preferredEnd };
          }
          return { start: addCalendarDays(now, -10), end: now };
        }
        if (preferredStart && preferredStart < avail[0]) {
          return { start: preferredStart, end: preferredEnd || addCalendarDays(preferredStart, 6), outOfRange: true, earliestDate: avail[0] };
        }
        if (preferredStart && preferredEnd && preferredStart <= preferredEnd) {
          const inWindow = avail.filter(dt => dt >= preferredStart && dt <= preferredEnd);
          if (inWindow.length && (Date.parse(preferredEnd) - Date.parse(preferredStart)) / 86400000 <= 30) {
            return { start: preferredStart, end: preferredEnd };
          }
          if (preferredStart <= avail.at(-1)) {
            const idx = avail.findIndex(dt => dt >= preferredStart);
            if (idx >= 0 && Math.abs((Date.parse(avail[idx] + 'T00:00:00Z') - Date.parse(preferredStart + 'T00:00:00Z')) / 86400000) <= 14) {
              const slice = avail.slice(Math.max(0, idx - 2), Math.min(avail.length, idx + 8));
              return { start: slice[0], end: slice.at(-1) };
            }
          }
          if (preferredStart && preferredEnd && preferredStart <= preferredEnd && (Date.parse(preferredEnd) - Date.parse(preferredStart)) / 86400000 <= 30) {
            return { start: preferredStart, end: preferredEnd };
          }
        }
        const recent = avail.slice(-8);
        return { start: recent[0], end: recent.at(-1) };
      }

      async function loadRecorded(symbol, start, end, targetDayIso = '') {
        pause();
        const request = ++generation;
        msg('Loading ' + symbol.toUpperCase() + ' historical option chain…', true);
        const q = new URLSearchParams({ mode: 'load', symbol: symbol.toUpperCase(), start, end });
        const j = await jsonResponse(await apiFetch('/api/nse-library?' + q));
        if (request !== generation) return;
        adopt(j.dataset || j.data || j, null, null, false, false, targetDayIso || start);
        close();
        msg('');
      }

      function currentFuture() {
        if (!d || !s) return null;
        const list = (d.byFrame.get(s.symbol + '|' + s.cursor) || []).filter(q => q.type === 'FUT' && q.expiry >= s.cursor.slice(0, 10));
        if (!list.length) return null;
        if (viewExpiry) {
          const sameMonth = list.filter(q => q.expiry.slice(0, 7) === viewExpiry.slice(0, 7));
          if (sameMonth.length) return sameMonth.sort((a, b) => a.expiry.localeCompare(b.expiry))[0];
        }
        return list.sort((a, b) => a.expiry.localeCompare(b.expiry))[0];
      }

      function greeks(q, refPrice, useFuturesCarry = false) {
        if (!q) return { iv: null, g: null };
        if (Number.isFinite(q.iv) && Number.isFinite(q.delta)) {
          return { iv: q.iv / 100, g: { delta: q.delta, gamma: q.gamma ?? 0, theta: q.theta ?? 0, vega: q.vega ?? 0, rho: q.rho ?? 0 } };
        }
        if (!Number.isFinite(refPrice) || refPrice <= 0 || !(q.close > 0)) return { iv: null, g: null };
        const days = Math.max(0, (Date.parse(q.expiry + 'T15:30:00+05:30') - M.instant(s.cursor)) / 86400000);
        const rate = (d.metadata.rate ?? s.settings.rate) / 100;
        const div = useFuturesCarry ? rate : (d.metadata.dividend ?? s.settings.dividend) / 100;
        let iv = d.metadata.modelled ? d.metadata.iv / 100 : Q.impliedVolatility(q.type, refPrice, q.strike, days, q.close, rate, div);
        if (iv === null && Number.isFinite(q.exchangeIv) && q.exchangeIv > 0) iv = q.exchangeIv / 100;
        if (iv !== null) return { iv, g: E.greeks(q.type, refPrice, q.strike, days, iv, rate, div, Boolean(useFuturesCarry)) };
        const boundaryDelta =
          q.type === 'CE'
            ? (refPrice > q.strike ? 1 : refPrice < q.strike ? 0 : 0.5)
            : (refPrice < q.strike ? -1 : refPrice > q.strike ? 0 : -0.5);
        return { iv: null, g: { delta: boundaryDelta, gamma: 0, theta: 0, vega: 0, rho: 0 } };
      }

      function computeAtmSummary(spot, future) {
        const refPrice = Number.isFinite(spot) && spot > 0 ? spot : (Number.isFinite(future?.close) ? future.close : null);
        const useFut = !(Number.isFinite(spot) && spot > 0) && Number.isFinite(future?.close);
        const strikes = [...new Set(chainRows.filter(q => q.type !== 'FUT').map(q => q.strike))].sort((a, b) => a - b);
        if (!strikes.length || !Number.isFinite(refPrice)) return { atmStrike: null, atmIvPct: d?.metadata?.modelled ? d.metadata.iv : null };
        const atmStrike = strikes.reduce((best, k) => (Math.abs(k - refPrice) < Math.abs(best - refPrice) ? k : best), strikes[0]);
        if (d?.metadata?.modelled && Number.isFinite(d.metadata.iv)) return { atmStrike, atmIvPct: d.metadata.iv };
        const ce = chainRows.find(q => q.type === 'CE' && q.strike === atmStrike);
        const pe = chainRows.find(q => q.type === 'PE' && q.strike === atmStrike);
        const ivs = [ce ? greeks(ce, refPrice, useFut).iv : null, pe ? greeks(pe, refPrice, useFut).iv : null].filter(x => Number.isFinite(x) && x > 0);
        const atmIvPct = ivs.length ? (ivs.reduce((a, b) => a + b, 0) / ivs.length) * 100 : null;
        return { atmStrike, atmIvPct };
      }

      function analysis(atmIvPct = null) {
        const open = P.valuation(d, s).positions.filter(p => !p.closed && p.enabled !== false);
        const first = open.map(p => p.expiry).sort()[0];
        if (first && (!payoffDate || payoffDate < s.cursor.slice(0, 10))) payoffDate = first;
        const cashSpot = d.spots.get(s.symbol + '|' + s.cursor);
        const fut = currentFuture();
        const effBasis = basis === 'spot' && (!Number.isFinite(cashSpot) || cashSpot <= 0) && fut ? 'future' : basis;
        const effExpiry = effBasis === 'future' && fut ? fut.expiry : viewExpiry;
        return A.analyze(d, s, {
          basis: effBasis,
          expiry: effExpiry,
          atmIv: atmIvPct,
          ...(first && payoffDate ? { payoffDate } : {}),
        });
      }

      function scaleRowGreeks(r, posObj) {
        if (!r?.greeks) return null;
        const lots = posObj ? posObj.remainingLots : Math.max(1, Math.round(r.units / (chainRows[0]?.lotSize || 1)));
        const units = r.units, side = r.side;
        if (greeksInRs) return { delta: r.greeks.delta * units * side, theta: r.greeks.theta * units * side, gamma: r.greeks.gamma * units * side, vega: r.greeks.vega * units * side };
        if (greeksInDecimals) return { delta: r.greeks.delta * lots * side, theta: r.greeks.theta * lots * side, gamma: r.greeks.gamma * lots * side, vega: r.greeks.vega * lots * side };
        return { delta: r.greeks.delta * lots * side * 100, theta: r.greeks.theta * units * side, gamma: r.greeks.gamma * lots * side * 100, vega: r.greeks.vega * units * side };
      }

      function computeDisplayTotals(a, v) {
        if (!a?.rows?.length) return null;
        const sum = { delta: 0, theta: 0, gamma: 0, vega: 0 };
        let anyValid = false;
        for (const r of a.rows) {
          const p = v.positions.find(x => x.id === r.id);
          const g = scaleRowGreeks(r, p);
          if (!g) continue;
          anyValid = true;
          sum.delta += g.delta; sum.theta += g.theta; sum.gamma += g.gamma; sum.vega += g.vega;
        }
        return anyValid ? sum : null;
      }

      function renderChart(a, v) {
        const box = el('chart-container'), subbar = el('payoff-subbar'), strip = el('greeks-strip');
        host.querySelectorAll('.opstra-tab-btn').forEach(b => {
          const active = b.dataset.tab === activeTab;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        if (subbar) subbar.hidden = activeTab !== 'payoff';
        if (strip) strip.hidden = activeTab !== 'payoff';

        if (activeTab === 'payoff') {
          root.IWSMPaperChart.render(box, a, { cursor: s.cursor, symbol: s.symbol, startDate: s.start });
          return;
        }
        if (activeTab === 'greeks') {
          if (a.empty) { box.innerHTML = '<p class="opstra-empty">' + esc(a.reason) + '</p>'; return; }
          const decDig = greeksInDecimals ? 4 : 2;
          const rows = a.rows.map(r => {
            const p = v.positions.find(x => x.id === r.id);
            const lots = p ? p.remainingLots : 1;
            const sg = scaleRowGreeks(r, p);
            const posLbl = (r.side === 1 ? '+' : '-') + lots + 'x ' + isoToOpstraExpiry(r.expiry) + ' ' + (r.type === 'FUT' ? 'FUT' : r.strike + r.type);
            return [esc(posLbl), r.iv === null ? '-' : numFixed(r.iv, 2), sg ? numFixed(sg.delta, decDig) : '-', sg ? numFixed(sg.theta, 2) : '-', sg ? numFixed(sg.gamma, greeksInDecimals ? 4 : 2) : '-', sg ? numFixed(sg.vega, 2) : '-'];
          });
          const totals = computeDisplayTotals(a, v);
          if (totals) {
            rows.push(['', '<strong>Positional Greeks</strong>', '<strong>' + numFixed(totals.delta, decDig) + '</strong>', '<strong>' + numFixed(totals.theta, 2) + '</strong>', '<strong>' + numFixed(totals.gamma, greeksInDecimals ? 4 : 2) + '</strong>', '<strong>' + numFixed(totals.vega, 2) + '</strong>']);
          }
          box.innerHTML =
            table(['Position', 'IV', 'Delta', 'Theta', 'Gamma', 'Vega'], rows, 'opstra-analysis-table opstra-greeks-table') +
            '<div class="opstra-greeks-checks">' +
            '<label class="opstra-check-item' + (greeksInRs ? ' is-disabled' : '') + '"><input type="checkbox" id="opstra-greeks-decimals" ' + (greeksInDecimals ? 'checked' : '') + (greeksInRs ? ' disabled' : '') + '> <span>Greeks in Decimals</span></label>' +
            '<label class="opstra-check-item' + (greeksInDecimals ? ' is-disabled' : '') + '"><input type="checkbox" id="opstra-greeks-rs" ' + (greeksInRs ? 'checked' : '') + (greeksInDecimals ? ' disabled' : '') + '> <span>Greeks in Rs</span></label>' +
            '</div>';
          const decChk = box.querySelector('#opstra-greeks-decimals'), rsChk = box.querySelector('#opstra-greeks-rs');
          if (decChk) decChk.onchange = () => { greeksInDecimals = decChk.checked; if (greeksInDecimals) greeksInRs = false; renderChart(a, v); };
          if (rsChk) rsChk.onchange = () => { greeksInRs = rsChk.checked; if (greeksInRs) greeksInDecimals = false; renderChart(a, v); };
          return;
        }
        const pnlRows = v.positions.map(p => {
          const lots = p.closed ? p.lots : p.remainingLots;
          const hasPartial = !p.closed && p.remainingLots < p.lots && Number.isFinite(p.realized) && Math.abs(p.realized) > 0.005;
          const posLbl = (p.side === 1 ? '+' : '-') + lots + 'x ' + isoToOpstraExpiry(p.expiry) + ' ' + (p.type === 'FUT' ? 'FUT' : p.strike + p.type) + (hasPartial ? ' (incl. partial exit)' : '');
          const legPnl = p.closed ? p.realized : ((p.pnl ?? 0) + (p.realized ?? 0));
          const cls = (legPnl ?? 0) >= 0 ? 'opstra-val-gain' : 'opstra-val-loss';
          const exitCell = p.closed ? trimZero(p.exit, 2) : (hasPartial && Number.isFinite(p.exit) ? trimZero(p.exit, 2) + ' (part)' : '—');
          return [esc(posLbl), trimZero(p.entry, 2), p.closed ? '-' : trimZero(p.mark, 2), exitCell, '<span class="' + cls + '">' + trimZero(legPnl ?? 0, 2) + '</span>'];
        });
        if (pnlRows.length) {
          const totVal = v.realized + v.unrealized;
          pnlRows.push(['', '', '', '<strong>Total P&amp;L</strong>', '<strong class="' + (totVal >= 0 ? 'opstra-val-gain' : 'opstra-val-loss') + '">' + trimZero(totVal, 2) + '</strong>']);
        }
        box.innerHTML = pnlRows.length
          ? table(['Position', 'Entry Price', 'Current Price', 'Exit Price', 'P&L'], pnlRows, 'opstra-analysis-table opstra-pnl-table')
          : '<p class="opstra-empty">No positions added yet.</p>';
      }

      // === Exact Opstra Interactive Calendar Popover Engine ===
      function closeCalendars() {
        activeCalendar = null;
        for (const id of ['start', 'payoff']) {
          const pop = el(id + '-cal');
          const inp = el(id + '-date');
          if (pop) pop.hidden = true;
          if (inp) inp.setAttribute('aria-expanded', 'false');
        }
      }

      function getAvailableDateSetForCalendar() {
        const sym = s?.symbol || 'NIFTY';
        const set = new Set();
        const perSym = symbolDates[sym] || archiveDates || [];
        for (const dt of perSym) set.add(dt);
        for (const h of historicalExpiries || []) {
          if (h.firstDate) set.add(h.firstDate);
          if (h.lastDate) set.add(h.lastDate);
        }
        if (d) {
          for (const fr of P.frames(d, s)) set.add(fr.slice(0, 10));
        }
        return set;
      }

      function renderCalendarPopover() {
        if (!activeCalendar) return;
        const { which, year, month, mode } = activeCalendar;
        const pop = el(which + '-cal');
        if (!pop) return;

        const today = todayIST();
        const curYr = Number(today.slice(0, 4));
        const selectedIso = which === 'start'
          ? (s?.cursor?.slice(0, 10) || today)
          : (payoffDate || viewExpiry || s?.cursor?.slice(0, 10) || today);
        const availSet = which === 'start' ? getAvailableDateSetForCalendar() : null;
        const minPayoff = which === 'payoff' ? (s?.cursor?.slice(0, 10) || '') : '';

        let bodyHtml = '';
        let titleLabel = MONTH_NAMES_FULL[month] + ' ' + year;

        if (mode === 'days') {
          const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
          const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
          const dayHeaders = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => '<span class="opstra-cal-dow">' + x + '</span>').join('');
          let cells = '';
          for (let i = 0; i < firstDow; i++) cells += '<span class="opstra-cal-empty"></span>';
          for (let day = 1; day <= daysInMonth; day++) {
            const iso = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
            const dow = (firstDow + day - 1) % 7;
            const isSel = iso === selectedIso;
            const isTod = iso === today;
            const isWeekend = dow === 0 || dow === 6;
            const isFutureStart = which === 'start' && iso > today;
            const isBeforeStartPayoff = which === 'payoff' && Boolean(minPayoff && iso < minPayoff);
            const hasData = which === 'start' && availSet && availSet.has(iso);
            const cls = [
              'opstra-cal-day',
              isSel ? 'is-selected' : '',
              isTod ? 'is-today' : '',
              hasData ? 'has-data' : '',
              (isWeekend || isFutureStart || isBeforeStartPayoff) && !isSel ? 'is-muted' : '',
            ].filter(Boolean).join(' ');
            cells += '<button type="button" class="' + cls + '" data-cal-iso="' + iso + '"' + ((isFutureStart || isBeforeStartPayoff) ? ' disabled' : '') + '>' + day + '</button>';
          }
          bodyHtml = '<div class="opstra-cal-dows">' + dayHeaders + '</div><div class="opstra-cal-days">' + cells + '</div>';
        } else if (mode === 'months') {
          titleLabel = String(year);
          bodyHtml = '<div class="opstra-cal-months">' + MONTH_NAMES_SHORT.map((mName, idx) =>
            '<button type="button" class="opstra-cal-month' + (idx === month ? ' is-selected' : '') + '" data-cal-month="' + idx + '">' + mName + '</button>'
          ).join('') + '</div>';
        } else {
          const years = [];
          const maxYr = which === 'payoff' ? curYr + 5 : curYr;
          for (let y = maxYr; y >= 2017; y--) years.push(y);
          titleLabel = 'Select Year';
          bodyHtml = '<div class="opstra-cal-years">' + years.map(y =>
            '<button type="button" class="opstra-cal-year' + (y === year ? ' is-selected' : '') + '" data-cal-year="' + y + '">' + y + '</button>'
          ).join('') + '</div>';
        }

        const qYears = which === 'start'
          ? [curYr, curYr - 1, curYr - 2, curYr - 3, curYr - 4, curYr - 5]
          : [Math.max(2017, Number((minPayoff || today).slice(0, 4))), curYr, curYr + 1, curYr + 2, curYr + 3, curYr + 4].filter((v, i, a) => a.indexOf(v) === i).slice(0, 6);
        const quickYearsHtml = '<div class="opstra-cal-quick-years" aria-label="Quick year jump">' +
          qYears.map(y =>
            '<button type="button" class="opstra-cal-qy' + (y === year ? ' is-active' : '') + '" data-cal-quick-year="' + y + '">' + y + '</button>'
          ).join('') +
        '</div>';

        pop.innerHTML =
          '<div class="opstra-cal-head">' +
          '<button type="button" class="opstra-cal-nav" data-cal-nav-year="-1" title="Previous Year" aria-label="Previous Year">«</button>' +
          '<button type="button" class="opstra-cal-nav" data-cal-nav="-1" title="Previous Month" aria-label="Previous Month">‹</button>' +
          '<button type="button" class="opstra-cal-title" data-cal-mode-toggle="1" title="Switch Month/Year view">' + esc(titleLabel) + '</button>' +
          '<button type="button" class="opstra-cal-nav" data-cal-nav="1" title="Next Month" aria-label="Next Month">›</button>' +
          '<button type="button" class="opstra-cal-nav" data-cal-nav-year="1" title="Next Year" aria-label="Next Year">»</button>' +
          '</div>' +
          bodyHtml +
          quickYearsHtml;
        pop.hidden = false;
      }

      function openCalendar(which) {
        const prevWhich = activeCalendar?.which;
        closeCalendars();
        if (prevWhich === which) return;
        const today = todayIST();
        const refIso = which === 'start'
          ? (s?.cursor?.slice(0, 10) || today)
          : (payoffDate || viewExpiry || s?.cursor?.slice(0, 10) || today);
        const [yr, mo] = refIso.split('-').map(Number);
        activeCalendar = { which, year: yr || Number(today.slice(0, 4)), month: (mo || Number(today.slice(5, 7))) - 1, mode: 'days' };
        el(which + '-date')?.setAttribute('aria-expanded', 'true');
        renderCalendarPopover();
      }

      async function selectStartDate(day) {
        if (!s || !d) return;
        const now = todayIST();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) { render(); return; }
        if (day > now) {
          render();
          msg('Future dates are not available (' + isoToDDMMYYYY(day) + ' > ' + isoToDDMMYYYY(now) + ').', true, true);
          return;
        }
        userPinnedHistoricalDate = day < defaultMinuteStartIST(now);
        pause();

        // Check if requested date is already inside the loaded dataset frames
        const existingAt = P.frames(d, s).find(t => t.startsWith(day));
        if (existingAt) {
          s = P.advance(d, s, existingAt);
          const frameExps = [...new Set((d.byFrame.get(s.symbol + '|' + s.cursor) || []).filter(q => q.type !== 'FUT').map(q => q.expiry))].sort();
          const hasOpen = P.valuation(d, s).positions.some(p => !p.closed);
          if (frameExps.length && (!hasOpen || !frameExps.includes(viewExpiry))) {
            viewExpiry = pickDefaultLoadedExpiry(frameExps, s.cursor);
          }
          if (!hasOpen || !payoffDate || payoffDate < day) payoffDate = viewExpiry || '';
          host.dataset.centeredChainKey = '';
          render();
          persist();
          msg('');
          return;
        }

        const exch = fnoExch(), sym = s.symbol;
        const clampedEnd = addCalendarDays(day, 6) > now ? now : addCalendarDays(day, 6);
        const reqGen = ++generation;
        msg('Loading ' + sym + ' option chain for ' + isoToDDMMYYYY(day) + '…', true);
        try {
          const exp = await brokerApi('expiries?' + new URLSearchParams({ underlying: sym, exch, start: day, end: clampedEnd }));
          if (reqGen !== generation) return;
          if (Array.isArray(exp.expiryDetails)) for (const item of exp.expiryDetails) if (item.iso) brokerExpiryDetails[item.iso] = item;
          availableExpiries = [...new Set((exp.expiries || []).map(brokerCodeToIso).filter(Boolean))].sort();
          // Always pick the nearest active front expiry for the newly selected Start Date (exact Opstra behavior)!
          const chosenExp = pickPreferredBrokerExpiry(exp, '', day);
          if (chosenExp) {
            const j = await brokerApi('replay?' + new URLSearchParams({ underlying: sym, exch, expiry: chosenExp, start: day, end: clampedEnd }));
            if (reqGen !== generation) return;
            adopt(j.dataset, null, null, false, false, day);
            const landed = s.cursor.slice(0, 10);
            if (landed !== day) {
              msg('No trading session on ' + isoToDDMMYYYY(day) + '; aligned to nearest trading day ' + isoToDDMMYYYY(landed) + '.');
            } else {
              msg('');
            }
            return;
          }
        } catch {}

        if (exch === 'nse_fo') {
          try {
            const win = resolveArchiveWindow(sym, day, clampedEnd);
            if (win.outOfRange) {
              render();
              msg('Historical archive for ' + sym + ' begins on ' + isoToDDMMYYYY(win.earliestDate) + ' — no data exists for ' + isoToDDMMYYYY(day) + '.', true, true);
              return;
            }
            await loadRecorded(sym, win.start, win.end, day);
            const landed = s.cursor.slice(0, 10);
            if (landed !== day) {
              msg('No trading session on ' + isoToDDMMYYYY(day) + '; aligned to ' + isoToDDMMYYYY(landed) + '.');
            }
            return;
          } catch {}
        }

        render();
        msg('Ticker is not Liquid or no option chain data is available for ' + sym + ' on ' + isoToDDMMYYYY(day) + '. Try another trading date.', true, true);
      }

      function selectPayoffDate(nextIso) {
        if (!s || !d || !/^\d{4}-\d{2}-\d{2}$/.test(nextIso)) { render(); return; }
        const curDay = s.cursor.slice(0, 10);
        const openLegs = P.valuation(d, s).positions.filter(p => !p.closed && p.enabled !== false);
        const maxExp = openLegs.map(p => p.expiry).sort().at(-1) || viewExpiry || '';
        if (nextIso < curDay) {
          msg('Pay-off Date (' + isoToDDMMYYYY(nextIso) + ') must be on or after Start Date (' + isoToDDMMYYYY(curDay) + ').', true, true);
          render();
          return;
        }
        payoffDate = nextIso;
        if (maxExp && nextIso > maxExp) {
          msg('Pay-off Date (' + isoToDDMMYYYY(nextIso) + ') is beyond contract expiry (' + isoToDDMMYYYY(maxExp) + ') — showing settled expiry payoff.');
        } else {
          msg('');
        }
        render();
      }

      // === Exact Opstra Inline Strategies Panel with Mini SVG Payoff Cards ===
      function buildStrategyCardSvg(tpl) {
        const spot = 100, step = 4;
        const legs = tpl.legs.map(tuple => {
          const [side, type, offset = 0, lots = 1, extra = 0] = Array.isArray(tuple)
            ? tuple
            : [tuple.side, tuple.type, tuple.offset || 0, tuple.lots || 1, tuple.extra || 0];
          const strike = type === 'FUT' ? spot : spot + offset * step;
          const days = 14 + extra;
          return {
            side,
            type,
            lots,
            strike,
            extra,
            premium: type === 'FUT' ? spot : Math.max(0.25, E.price(type, spot, strike, days, 0.22, 0.06, 0)),
          };
        });
        const maxOff = Math.max(3, ...legs.map(l => Math.abs((l.strike - spot) / step)));
        const halfSpan = Math.min(34, Math.max(16, (maxOff + 2.5) * step));
        const pts = [];
        for (let i = 0; i <= 36; i++) {
          const px = spot - halfSpan + (2 * halfSpan * i) / 36;
          let yVal = 0;
          for (const l of legs) {
            const val = l.type === 'FUT'
              ? px
              : (l.extra > 0
                  ? E.price(l.type, px, l.strike, l.extra, 0.22, 0.06, 0)
                  : Math.max(0, l.type === 'CE' ? px - l.strike : l.strike - px));
            yVal += l.side * l.lots * (val - l.premium);
          }
          pts.push({ px, yVal });
        }
        const yVals = pts.map(p => p.yVal).filter(Number.isFinite);
        const rawMin = Math.min(0, ...yVals), rawMax = Math.max(0, ...yVals);
        const padY = Math.max(0.5, (rawMax - rawMin) * 0.12);
        const yMin = rawMin - padY, yMax = rawMax + padY;
        const W = 74, H = 52, pad = 5;
        const sx = i => pad + (i / (pts.length - 1)) * (W - 2 * pad);
        const sy = v => pad + (1 - (v - yMin) / (yMax - yMin || 1)) * (H - 2 * pad);
        const y0 = sy(0);
        let gainPoly = '', lossPoly = '', gainLine = '', lossLine = '';
        for (let i = 1; i < pts.length; i++) {
          const a = { x: sx(i - 1), y: sy(pts[i - 1].yVal), v: pts[i - 1].yVal };
          const b = { x: sx(i), y: sy(pts[i].yVal), v: pts[i].yVal };
          const addSeg = (p1, p2, cls) => {
            const pSeg = 'M' + p1.x.toFixed(1) + ',' + y0.toFixed(1) + 'L' + p1.x.toFixed(1) + ',' + p1.y.toFixed(1) + 'L' + p2.x.toFixed(1) + ',' + p2.y.toFixed(1) + 'L' + p2.x.toFixed(1) + ',' + y0.toFixed(1) + 'Z';
            const lSeg = 'M' + p1.x.toFixed(1) + ',' + p1.y.toFixed(1) + 'L' + p2.x.toFixed(1) + ',' + p2.y.toFixed(1);
            if (cls === 'g') { gainPoly += pSeg; gainLine += lSeg; } else { lossPoly += pSeg; lossLine += lSeg; }
          };
          if (a.v * b.v < 0) {
            const t = -a.v / (b.v - a.v);
            const mid = { x: a.x + (b.x - a.x) * t, y: y0, v: 0 };
            addSeg(a, mid, a.v >= 0 ? 'g' : 'l');
            addSeg(mid, b, b.v >= 0 ? 'g' : 'l');
          } else addSeg(a, b, (a.v + b.v) >= 0 ? 'g' : 'l');
        }
        return (
          '<svg viewBox="0 0 ' + W + ' ' + H + '" class="opstra-strat-svg" aria-hidden="true">' +
          '<path d="' + gainPoly + '" fill="var(--op-gain)" fill-opacity="0.24"/>' +
          '<path d="' + lossPoly + '" fill="var(--op-loss)" fill-opacity="0.24"/>' +
          '<line x1="' + pad + '" y1="' + y0.toFixed(1) + '" x2="' + (W - pad) + '" y2="' + y0.toFixed(1) + '" stroke="var(--op-border)" stroke-width="1"/>' +
          '<path d="' + gainLine + '" fill="none" stroke="var(--op-gain)" stroke-width="2" stroke-linecap="round"/>' +
          '<path d="' + lossLine + '" fill="none" stroke="var(--op-loss)" stroke-width="2" stroke-linecap="round"/>' +
          '</svg>'
        );
      }

      const SIM_REF_NAMES = {
        'Iron Condor (Credit)': 'Short Iron Condor',
        'Iron Condor (Debit)': 'Long Iron Condor',
        'Iron Butterfly (Credit)': 'Short Iron Fly',
        'Iron Butterfly (Debit)': 'Long Iron Fly',
      };
      const SIM_ORDER = {
        Bullish: ['Long Future', 'Long Call', 'Short Put', 'Bull Call Spread', 'Bull Put Spread', 'Call Ratio Back Spread', 'Long Synthetic', 'Range Forward', 'Bullish Butterfly', 'Bullish Condor'],
        Bearish: ['Short Future', 'Long Put', 'Short Call', 'Bear Call Spread', 'Bear Put Spread', 'Put Ratio Back Spread', 'Short Synthetic', 'Risk Reversal', 'Bearish Butterfly', 'Bearish Condor'],
        Neutral: ['Long Straddle', 'Short Straddle', 'Long Strangle', 'Short Strangle', 'Jade Lizard', 'Reverse Jade Lizard', 'Call Ratio Spread', 'Put Ratio Spread', 'Batman Strategy', 'Long Iron Fly', 'Short Iron Fly', 'Long Iron Condor', 'Short Iron Condor', 'Call Butterfly', 'Put Butterfly', 'Call Calendar', 'Put Calendar'],
      };
      const simTplDisplayName = t => SIM_REF_NAMES[t.name] || t.name;

      function renderStrategiesPanel() {
        const panel = el('strategies-panel');
        const cards = el('strat-cards');
        if (!panel || !cards) return;
        panel.hidden = !stratPanelOpen;
        el('btn-strategies')?.setAttribute('aria-expanded', String(stratPanelOpen));
        if (!stratPanelOpen) return;
        host.querySelectorAll('.opstra-strat-cat').forEach(btn => {
          const active = btn.dataset.outlook === stratOutlook;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-selected', String(active));
        });
        const order = SIM_ORDER[stratOutlook] || SIM_ORDER.Bullish;
        cards.innerHTML = order.map(name => {
          const idx = E.templates.findIndex(t => simTplDisplayName(t) === name);
          if (idx < 0) return '';
          const t = E.templates[idx];
          return (
            '<button type="button" class="opstra-strat-card" data-tpl-idx="' + idx + '" title="Deploy ' + esc(name) + ' on ' + esc(isoToOpstraExpiry(viewExpiry)) + '">' +
            buildStrategyCardSvg(t) +
            '<span class="opstra-strat-name">' + esc(name) + '</span>' +
            '</button>'
          );
        }).join('');
      }

      const catalogue = root.IWSMSimulatorCatalogue;
      let browserStorage = null;
      try { browserStorage = root.localStorage; } catch {}
      let brokerInstruments = catalogue?.read(browserStorage) || [], catalogueTask = null, catalogueAt = 0;

      function instrumentChoice(value) {
        const [exchange, symbol] = String(value || 'nse_fo|NIFTY').includes('|') ? String(value).split('|') : ['nse_fo', String(value || 'NIFTY')];
        return { exchange, symbol };
      }

      function activeInstrumentMeta(symbol, exchange) {
        return brokerInstruments.find(x => x.symbol === symbol && x.exchange === exchange) || null;
      }

      function aliasesFor(sym) { return COMPANY_ALIASES[String(sym || '').toUpperCase()] || []; }
      function primaryNameFor(sym) { const list = aliasesFor(sym); return list.length ? list[0] : ''; }

      function matchesQuery(sym, und, qUpper) {
        if (!qUpper) return true;
        const sU = String(sym || '').toUpperCase(), uU = String(und || '').toUpperCase();
        if (sU.includes(qUpper) || uU.includes(qUpper)) return true;
        return aliasesFor(sU).some(a => a.includes(qUpper));
      }

      function buildSelectableCatalogue() {
        const map = new Map();
        for (const x of brokerInstruments) {
          if (x.chainAvailable === false) continue;
          if (x.exchange === 'nse_fo' || (x.exchange === 'bse_fo' && x.symbol === 'SENSEX')) {
            const key = x.exchange + '|' + x.symbol;
            if (!map.has(key)) map.set(key, x);
          }
        }
        for (const sym of symbols) {
          if (['SENSEX', 'BANKEX', 'SENSEX50'].includes(sym)) continue;
          const key = 'nse_fo|' + sym;
          if (!map.has(key)) map.set(key, { symbol: sym, underlying: sym, exchange: 'nse_fo', kind: ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTYNXT50'].includes(sym) ? 'index' : 'stock' });
        }
        if (!map.has('nse_fo|NIFTY')) map.set('nse_fo|NIFTY', { symbol: 'NIFTY', underlying: 'NIFTY', exchange: 'nse_fo', kind: 'index', lotSize: 65 });
        return [...map.values()];
      }

      function findMatchingInstruments(query) {
        const q = String(query || '').trim().toUpperCase();
        const all = buildSelectableCatalogue();
        const extras = brokerInstruments.filter(x => x.exchange === 'bse_fo' && x.kind === 'index' && x.symbol !== 'SENSEX');
        const pool = q ? [...all, ...extras].filter(x => matchesQuery(x.symbol, x.underlying, q)) : all;
        const dedup = [], seen = new Set();
        for (const x of pool) {
          const k = x.exchange + '|' + x.symbol;
          if (seen.has(k)) continue;
          seen.add(k);
          dedup.push(x);
        }
        return dedup.sort((a, b) => {
          if (q) {
            const aExact = a.symbol.toUpperCase() === q ? 0 : aliasesFor(a.symbol).some(al => al === q || al.startsWith(q)) ? 1 : a.symbol.toUpperCase().startsWith(q) ? 2 : 3;
            const bExact = b.symbol.toUpperCase() === q ? 0 : aliasesFor(b.symbol).some(al => al === q || al.startsWith(q)) ? 1 : b.symbol.toUpperCase().startsWith(q) ? 2 : 3;
            if (aExact !== bExact) return aExact - bExact;
          } else {
            const aIdx = a.kind === 'index' ? 0 : 1, bIdx = b.kind === 'index' ? 0 : 1;
            if (aIdx !== bIdx) return aIdx - bIdx;
          }
          if (a.exchange !== b.exchange) return a.exchange === 'nse_fo' ? -1 : 1;
          return a.symbol.localeCompare(b.symbol);
        });
      }

      function instrumentOptions(symbol, exchange = 'nse_fo') {
        const selected = exchange + '|' + symbol;
        const all = buildSelectableCatalogue();
        const indices = all.filter(x => x.kind === 'index').sort((a, b) => a.symbol.localeCompare(b.symbol));
        const stocks = all.filter(x => x.kind !== 'index').sort((a, b) => a.symbol.localeCompare(b.symbol));
        let html = '';
        if (indices.length) {
          html += '<optgroup label="Indices">' + indices.map(x => {
            const k = x.exchange + '|' + x.symbol;
            return '<option value="' + esc(k) + '" ' + (k === selected ? 'selected' : '') + '>' + esc(x.symbol + (x.exchange === 'bse_fo' ? ' (BSE)' : '')) + '</option>';
          }).join('') + '</optgroup>';
        }
        if (stocks.length) {
          html += '<optgroup label="NSE F&O Stocks">' + stocks.map(x => {
            const k = x.exchange + '|' + x.symbol;
            const alias = primaryNameFor(x.symbol);
            return '<option value="' + esc(k) + '" ' + (k === selected ? 'selected' : '') + '>' + esc(x.symbol + (alias && alias !== x.symbol ? ' — ' + alias : '')) + '</option>';
          }).join('') + '</optgroup>';
        }
        return html || '<option value="' + esc(selected) + '" selected>' + esc(symbol) + '</option>';
      }

      function renderComboDropdown() {
        const box = el('search-matches'), input = el('symbol-search');
        if (!box || !input) return;
        if (!comboOpen) { box.hidden = true; input.setAttribute('aria-expanded', 'false'); return; }
        const matches = findMatchingInstruments(comboFilter).slice(0, 60);
        input.setAttribute('aria-expanded', 'true');
        box.hidden = false;
        if (!matches.length) {
          box.innerHTML = '<div class="opstra-combo-empty">No F&amp;O contract matches "' + esc(comboFilter.trim().toUpperCase()) + '"</div>';
          return;
        }
        const curKey = s ? fnoExch() + '|' + s.symbol : 'nse_fo|NIFTY';
        box.innerHTML = matches.map(x => {
          const key = x.exchange + '|' + x.symbol;
          const alias = primaryNameFor(x.symbol);
          const tag = x.exchange === 'bse_fo' ? 'BSE' : (x.kind === 'index' ? 'INDEX' : 'NSE');
          return (
            '<button type="button" role="option" class="opstra-combo-item' + (key === curKey ? ' is-selected' : '') + '" data-pick-symbol="' + esc(key) + '" aria-selected="' + String(key === curKey) + '">' +
            '<span class="opstra-combo-sym">' + esc(x.symbol) + (alias && alias !== x.symbol ? ' <small>' + esc(alias) + '</small>' : '') + '</span>' +
            '<span class="opstra-combo-tag">' + tag + '</span>' +
            '</button>'
          );
        }).join('');
      }

      function closeCombo(restoreSymbol = true) {
        comboOpen = false;
        comboFilter = '';
        if (restoreSymbol && s && el('symbol-search')) el('symbol-search').value = s.symbol;
        renderComboDropdown();
      }

      async function refreshInstruments() {
        if (catalogueTask && Date.now() - catalogueAt > 300000) catalogueTask = null;
        if (!catalogueTask) {
          catalogueAt = Date.now();
          catalogueTask = brokerApi('instruments')
            .then(j => {
              if (!Array.isArray(j.instruments) || !j.instruments.length) throw Error('Instrument catalog empty');
              brokerInstruments = j.instruments;
              catalogue?.save(browserStorage, brokerInstruments);
              return j;
            })
            .catch(e => { catalogueTask = null; throw e; });
        }
        return catalogueTask;
      }

      function pickPreferredBrokerExpiry(expRes, preferIso = '', refIso = '') {
        const list = expRes?.expiries || [];
        if (!list.length) return '';
        if (preferIso) {
          const exact = list.find(x => brokerCodeToIso(x) === preferIso);
          if (exact) return exact;
        }
        const cutoff = refIso || todayIST();
        const nonExpired = list.find(x => {
          const iso = brokerCodeToIso(x);
          return iso && iso >= cutoff;
        });
        return nonExpired || list[0];
      }

      async function syncHistoricalExpiries(force = false) {
        if (!s || !d) return;
        const exch = fnoExch();
        const key = exch + '|' + s.symbol;
        if (!force && historicalExpKey === key && historicalExpiries.length) return;
        historicalExpKey = key;
        try {
          const j = await brokerApi('expiries-history?' + new URLSearchParams({ underlying: s.symbol, exch, years: '5' }));
          if (!s || (fnoExch() + '|' + s.symbol) !== key) return;
          historicalExpiries = Array.isArray(j?.expiries) ? j.expiries : [];
          renderExpirySelectOnly();
        } catch {
          if ((fnoExch() + '|' + (s?.symbol || '')) === key) historicalExpiries = [];
        }
      }

      async function syncAvailableExpiries(force = false) {
        if (!s || !d) return;
        const exch = fnoExch();
        const curDay = s.cursor.slice(0, 10);
        const key = [exch, s.symbol, curDay].join('|');
        syncHistoricalExpiries(false).catch(() => {});
        if (!force && expirySyncKey === key && availableExpiries.length) return;
        expirySyncKey = key;
        try {
          const j = await brokerApi('expiries?' + new URLSearchParams({ underlying: s.symbol, exch, start: curDay, end: s.end >= curDay ? s.end : curDay }));
          if (!s || [fnoExch(), s.symbol, s.cursor.slice(0, 10)].join('|') !== key) return;
          if (Array.isArray(j.expiryDetails)) for (const item of j.expiryDetails) if (item.iso) brokerExpiryDetails[item.iso] = item;
          const isos = (j.expiries || []).map(brokerCodeToIso).filter(Boolean);
          availableExpiries = [...new Set(isos)].sort();
          renderExpirySelectOnly();
        } catch {}
      }

      function renderExpirySelectOnly() {
        if (!s || !d || !el('expiry-select') || loading) return;
        const curDay = s.cursor.slice(0, 10);
        const frameExps = [...new Set((d.byFrame.get(s.symbol + '|' + s.cursor) || []).filter(q => q.type !== 'FUT').map(q => q.expiry))].sort();
        const loadedExps = frameExps.length ? frameExps : [...new Set(d.contracts.filter(q => q.symbol === s.symbol && q.type !== 'FUT').map(q => q.expiry))].sort();
        const activeExps = [...new Set([...loadedExps, ...availableExpiries])].filter(e => e >= curDay).sort();
        const displayActive = activeExps.length ? activeExps : loadedExps;
        if (!viewExpiry || !loadedExps.includes(viewExpiry)) viewExpiry = pickDefaultLoadedExpiry(loadedExps, s.cursor) || displayActive[0] || '';

        const activeSet = new Set(displayActive);
        const laterExps = (historicalExpiries || [])
          .filter(h => h.iso && h.iso > curDay && !activeSet.has(h.iso))
          .sort((a, b) => a.iso.localeCompare(b.iso));
        const pastExps = (historicalExpiries || [])
          .filter(h => h.iso && h.iso < curDay && !activeSet.has(h.iso))
          .sort((a, b) => b.iso.localeCompare(a.iso));

        const activeHtml = displayActive
          .map(e => '<option value="' + esc(e) + '" ' + (e === viewExpiry ? 'selected' : '') + '>' + esc(isoToOpstraExpiry(e)) + '</option>')
          .join('');
        let html = '<optgroup label="Active Expiries (' + esc(isoToDDMMYYYY(curDay)) + ')">' + activeHtml + '</optgroup>';
        if (laterExps.length) {
          html += '<optgroup label="Later &amp; Current Expiries">' + laterExps
            .map(h => '<option value="' + esc(h.iso) + '" ' + (h.iso === viewExpiry ? 'selected' : '') + '>' + esc(isoToOpstraExpiry(h.iso)) + (h.hasMinute ? ' (1m)' : '') + '</option>')
            .join('') + '</optgroup>';
        }
        if (pastExps.length) {
          html += '<optgroup label="Previous Expiries (5-Year Archive)">' + pastExps
            .map(h => '<option value="' + esc(h.iso) + '" ' + (h.iso === viewExpiry ? 'selected' : '') + '>' + esc(isoToOpstraExpiry(h.iso)) + (h.hasMinute ? ' (1m)' : '') + '</option>')
            .join('') + '</optgroup>';
        }
        el('expiry-select').innerHTML = (laterExps.length || pastExps.length) ? html : activeHtml;
      }

      async function fetchBestIntradayReplay({ sym, exch, anchorDay = '', preferExpiryIso = '', hasOpenLegs = false, strictAnchor = false }) {
        const now = todayIST();
        const recentStart = defaultMinuteStartIST(now);
        const isLocalOrigin = /^(127\.0\.0\.1|localhost)$/i.test(root.location?.hostname || '');
        const hasLiveApi = isLocalOrigin || Boolean(await probeLocalBackend());

        async function tryWindow(winStart, winEnd, prefExp) {
          if (!winStart || !winEnd || winStart > winEnd) return null;
          try {
            const expRes = await brokerApi('expiries?' + new URLSearchParams({ underlying: sym, exch, start: winStart, end: winEnd }));
            if (Array.isArray(expRes?.expiryDetails)) for (const item of expRes.expiryDetails) if (item.iso) brokerExpiryDetails[item.iso] = item;
            if (expRes?.historicalOnly && !expRes?.parquetMinuteAvailable && !(expRes?.minuteExpiries && expRes.minuteExpiries.length)) return null;
            const minutePool = expRes?.minuteExpiries?.length ? { ...expRes, expiries: expRes.minuteExpiries } : expRes;
            const chosenExp = pickPreferredBrokerExpiry(minutePool, prefExp, winStart);
            if (!chosenExp) return null;
            const j = await brokerApi('replay?' + new URLSearchParams({ underlying: sym, exch, expiry: chosenExp, start: winStart, end: winEnd }));
            if (rawHasSubdayBars(j?.dataset, sym)) {
              const dsDates = [...new Set((j.dataset.contracts || []).map(c => String(c.timestamp || c.date || '').slice(0, 10)).filter(Boolean))];
              if (strictAnchor && anchorDay && !dsDates.includes(anchorDay)) return null;
              return { dataset: j.dataset, chosenExp, expRes, notice: j.notice, winStart, winEnd };
            }
          } catch {}
          return null;
        }

        if (anchorDay && anchorDay < recentStart) {
          const rawEnd = addCalendarDays(anchorDay, 4);
          const hitAnchor = await tryWindow(anchorDay, rawEnd > now ? now : rawEnd, preferExpiryIso);
          if (hitAnchor) return hitAnchor;
          if (strictAnchor) return null;
        }

        if (!(hasLiveApi && exch === 'bse_fo' && !brokerAuth.connected)) {
          const prefForRecent = preferExpiryIso && (preferExpiryIso >= now || (hasOpenLegs && preferExpiryIso >= recentStart)) ? preferExpiryIso : '';
          const hitRecent = await tryWindow(recentStart, now, prefForRecent);
          if (hitRecent) return hitRecent;
          if (prefForRecent) {
            const hitRecentDefault = await tryWindow(recentStart, now, '');
            if (hitRecentDefault) return hitRecentDefault;
          }
        }

        if (!strictAnchor && hasLiveApi) {
          try {
            const st = await brokerApi('market-status?' + new URLSearchParams({ underlying: sym, exch }));
            const pqLatest = st.parquetCoverage?.symbols?.[0]?.latestDate;
            if (pqLatest) {
              const hitParquet = await tryWindow(addCalendarDays(pqLatest, -3), pqLatest, '');
              if (hitParquet) return hitParquet;
            }
          } catch {}
        }

        return null;
      }

      async function setTimeframe(tf, pendingStepDir = 0) {
        const nextTf = Number(tf);
        if (![1, 5, 15, 30, 1440].includes(nextTf)) return;
        const wasPlaying = Boolean(timer);
        const prevTf = activeTimeframe;
        pause();
        activeTimeframe = nextTf;
        if (nextTf < 1440) preferredIntradayTf = nextTf;
        if (el('timeframe')) el('timeframe').value = String(nextTf);

        if (!s || !d) return;

        if (nextTf === 1440) {
          const frames = P.frames(d, s);
          const uniqueDays = new Set(frames.map(t => t.slice(0, 10)));
          if (uniqueDays.size < 3 && !(s.events && s.events.length)) {
            msg('Loading multi-day ' + s.symbol + ' history for 1 Day timeframe…', true);
            await upgradeToMultiDayFor1D(pendingStepDir);
            msg('');
          }
          render();
          if (wasPlaying && P.frames(d, s).length > 1) el('btn-play').click();
          return;
        }

        const base = resolution();
        const needIntradayUpgrade = !hasGenuineSubdayBars(d, s) || nextTf < base;
        if (needIntradayUpgrade) {
          const myTfSeq = ++tfSwitchSeq;
          const sym = s.symbol, exch = fnoExch(), anchorDay = s.cursor.slice(0, 10);
          const strictHistorical = anchorDay < defaultMinuteStartIST(todayIST());
          msg('Loading 1-minute ' + sym + ' data for ' + isoToDDMMYYYY(anchorDay) + '…', true);
          const res = await fetchBestIntradayReplay({
            sym,
            exch,
            anchorDay,
            preferExpiryIso: viewExpiry,
            hasOpenLegs: Boolean(s.events?.length),
            strictAnchor: strictHistorical,
          });
          if (myTfSeq !== tfSwitchSeq) return;
          if (res?.dataset) {
            availableExpiries = [...new Set((res.expRes?.expiries || []).map(brokerCodeToIso).filter(Boolean))].sort();
            activeTimeframe = nextTf;
            adopt(res.dataset, null, null, true, false, anchorDay);
            activeTimeframe = nextTf;
            if (pendingStepDir !== 0) {
              await frameStep(pendingStepDir * nextTf);
              msg('');
              return;
            }
            render();
            msg('');
            return;
          }
          if (!hasGenuineSubdayBars(d, s)) {
            activeTimeframe = 1440;
          } else {
            activeTimeframe = prevTf >= base ? prevTf : Math.max(base, 5);
          }
          if (el('timeframe')) el('timeframe').value = String(activeTimeframe);
          render();
          const isLocalHost = /^(127\.0\.0\.1|localhost)$/i.test(root.location?.hostname || '');
          const hasLiveConn = isLocalHost || Boolean(apiBase) || Boolean(root.IWSMLiveSync?.hasLiveBackend?.());
          const isIndexSym = ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTYNXT50', 'SENSEX', 'BANKEX'].includes(sym);
          if (!hasLiveConn && anchorDay < defaultMinuteStartIST(todayIST())) {
            msg(
              '5-year 1-minute historical bars (2021–2026) require your local IWSM server (open http://127.0.0.1:4174/strategy-builder.html or connect its URL in the top Live bar). Showing verified daily close on GitHub Pages — use 1 DAY step or switch to today\'s active session for 1-min bars.',
              true
            );
          } else if (exch === 'nse_fo' && !['NIFTY', 'BANKNIFTY'].includes(sym) && anchorDay < defaultMinuteStartIST(todayIST())) {
            msg(
              'Historical 1-minute bars for expired ' + (isIndexSym ? 'index' : 'stock') + ' options (' + sym + ' on ' + isoToDDMMYYYY(anchorDay) + ') are not supplied by NSE/Alice Blue; showing verified official NSE daily close (use 1 DAY step). Live 1-minute bars work for ' + sym + ' on active sessions, and full 5-year 1-minute archives (2021–2026) are available for NIFTY, BANKNIFTY & SENSEX.',
              true
            );
          } else {
            msg('1-minute intraday bars are unavailable for ' + sym + ' on ' + isoToDDMMYYYY(anchorDay) + '. Showing verified daily close — use 1 DAY step or choose a 1-minute date.', true);
          }
          return;
        }

        render();
        if (wasPlaying && P.frames(d, s).length > 1) el('btn-play').click();
      }

      async function switchExpiry(targetIso) {
        if (!s || !d || !targetIso) return;
        pause();
        tfSwitchSeq++;
        const myExpSeq = ++expirySwitchSeq;
        const curDay = s.cursor.slice(0, 10);
        const now = todayIST();
        const isDistantArchiveJump = targetIso < curDay || (targetIso > addCalendarDays(curDay, 90) && (userPinnedHistoricalDate || curDay < defaultMinuteStartIST(now)));
        const alreadyOnDay = !isDistantArchiveJump && (d.byFrame.get(s.symbol + '|' + s.cursor) || []).some(q => q.expiry === targetIso && q.type !== 'FUT');
        const hasOpenPos = P.valuation(d, s).positions.some(p => !p.closed);
        if (alreadyOnDay) {
          viewExpiry = targetIso;
          if (!hasOpenPos && !payoffDate) payoffDate = targetIso;
          chainPage = 1;
          host.dataset.centeredChainKey = '';
          msg('');
          render();
          return;
        }
        const anyFrameInLoaded = !isDistantArchiveJump && P.frames(d, s).find(t => (d.byFrame.get(s.symbol + '|' + t) || []).some(q => q.expiry === targetIso && q.type !== 'FUT'));
        if (anyFrameInLoaded) {
          viewExpiry = targetIso;
          if (!hasOpenPos && !payoffDate) payoffDate = targetIso;
          chainPage = 1;
          host.dataset.centeredChainKey = '';
          msg('');
          change(P.advance(d, s, anyFrameInLoaded));
          return;
        }

        const exch = fnoExch(), sym = s.symbol, code = isoToBrokerCode(targetIso);
        const isListedOnCurDay = availableExpiries.includes(targetIso) && targetIso >= curDay && !isDistantArchiveJump;
        const isReturningToLive = targetIso > now && curDay < defaultMinuteStartIST(now);
        const isJumpingToArchiveExpiry = !isReturningToLive && (targetIso < curDay || !isListedOnCurDay);
        let reqStart = curDay;
        let reqEnd = targetIso < addCalendarDays(curDay, 6) ? targetIso : addCalendarDays(curDay, 6) > now ? now : addCalendarDays(curDay, 6);
        let landDay = curDay;

        if (isReturningToLive) {
          userPinnedHistoricalDate = false;
          reqStart = defaultMinuteStartIST(now);
          reqEnd = now;
          landDay = '';
        } else if (isJumpingToArchiveExpiry) {
          userPinnedHistoricalDate = true;
          const histMeta = (historicalExpiries || []).find(h => h.iso === targetIso);
          const expEnd = histMeta?.lastDate && histMeta.lastDate <= targetIso ? histMeta.lastDate : targetIso;
          const rawStart = addCalendarDays(expEnd, -6);
          reqEnd = expEnd > now ? now : expEnd;
          reqStart = histMeta?.firstDate && histMeta.firstDate > rawStart ? histMeta.firstDate : rawStart;
          if (reqStart > reqEnd) reqStart = reqEnd;
          landDay = reqStart;
        }

        const reqGen = ++generation;
        const preserveExisting = !isJumpingToArchiveExpiry && !isReturningToLive;
        chainRows = [];
        el('chain-body').innerHTML = '<tr><td colspan="11" class="opstra-empty">Loading ' + esc(sym + ' ' + isoToOpstraExpiry(targetIso)) + '…</td></tr>';
        try {
          const keepTf = activeTimeframe;
          const j = await brokerApi('replay?' + new URLSearchParams({ underlying: sym, exch, expiry: code, start: reqStart, end: reqEnd }));
          if (myExpSeq !== expirySwitchSeq || reqGen !== generation) return;
          adopt(j.dataset, null, null, preserveExisting, false, landDay);
          viewExpiry = targetIso;
          if (!hasOpenPos || !preserveExisting) payoffDate = targetIso;
          chainPage = 1;
          if (d.kind !== 'daily' && hasGenuineSubdayBars(d, s) && keepTf < 1440) activeTimeframe = keepTf;
          host.dataset.centeredChainKey = '';
          expirySyncKey = '';
          syncAvailableExpiries(true).catch(() => {});
          render();
          persist();
          if (isJumpingToArchiveExpiry) {
            msg('Loaded historical expiry ' + isoToOpstraExpiry(targetIso) + ' (' + isoToDDMMYYYY(s.cursor.slice(0, 10)) + ').');
          } else {
            msg('');
          }
        } catch (err) {
          if (myExpSeq !== expirySwitchSeq) return;
          render();
          msg('Could not load expiry ' + isoToOpstraExpiry(targetIso) + ': ' + (err.message || String(err)), true, true);
        }
      }

      const ICON_EDIT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
      const ICON_FLIP = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>';
      const ICON_EXIT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';
      const ICON_TRASH = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';

      function renderDrawer(allStrikes, spot, future, atmStrike, refForChain, useFutForChain, maxCallOi, maxPutOi) {
        if (!drawerOpen) return;
        const tbody = el('drawer-body');
        if (!tbody) return;
        el('drawer-title').textContent = (viewExpiry ? isoToOpstraExpiry(viewExpiry) : s.symbol) + ' - Option Chain';
        el('drawer-spot').textContent = Number.isFinite(spot) ? trimZero(spot, 2) : '-';
        el('drawer-fut').textContent = Number.isFinite(future?.close) ? trimZero(future.close, 2) : '-';
        el('drawer-clock').textContent = formatOpstraClock(s.cursor);
        const addBtn = el('drawer-add');
        addBtn.textContent = 'ADD POSITION(' + pendingDrawerLegs.size + ')';
        addBtn.disabled = pendingDrawerLegs.size === 0;

        let strikes = allStrikes;
        if (atmStrike !== null && strikes.length > 37) {
          const idx = strikes.indexOf(atmStrike);
          if (idx >= 0) strikes = strikes.slice(Math.max(0, idx - 18), idx + 19);
        }

        tbody.innerHTML = strikes.map(k => {
          const ce = chainRows.find(q => q.type === 'CE' && q.strike === k);
          const pe = chainRows.find(q => q.type === 'PE' && q.strike === k);
          const gCe = ce ? greeks(ce, refForChain, useFutForChain) : { g: null };
          const gPe = pe ? greeks(pe, refForChain, useFutForChain) : { g: null };
          const ceKey = ce ? 'CE|' + k : '', peKey = pe ? 'PE|' + k : '';
          const ceSel = ceKey ? pendingDrawerLegs.get(ceKey)?.side : 0;
          const peSel = peKey ? pendingDrawerLegs.get(peKey)?.side : 0;
          const cOiPct = ce && Number.isFinite(ce.oi) ? Math.min(100, Math.round((ce.oi / maxCallOi) * 100)) : 0;
          const pOiPct = pe && Number.isFinite(pe.oi) ? Math.min(100, Math.round((pe.oi / maxPutOi) * 100)) : 0;
          const isAtm = k === atmStrike;
          const ceIdx = ce ? chainRows.indexOf(ce) : -1, peIdx = pe ? chainRows.indexOf(pe) : -1;
          return (
            '<tr' + (isAtm ? ' class="opstra-row-atm"' : '') + '>' +
            '<td class="opstra-drawer-act">' +
            '<button type="button" class="opstra-mini-bs opstra-mini-b' + (ceSel === 1 ? ' active' : '') + '" data-dkey="' + ceKey + '" data-dquote="' + ceIdx + '" data-dside="1" ' + (!ce ? 'disabled' : '') + '>B</button>' +
            '<button type="button" class="opstra-mini-bs opstra-mini-s' + (ceSel === -1 ? ' active' : '') + '" data-dkey="' + ceKey + '" data-dquote="' + ceIdx + '" data-dside="-1" ' + (!ce ? 'disabled' : '') + '>S</button>' +
            '</td>' +
            '<td>' + (gCe.g ? trimZero(gCe.g.delta * 100, 2) + 'Δ' : '-') + '</td>' +
            '<td class="opstra-drawer-ltp">' + (ce ? '<span>' + trimZero(ce.close, 2) + '</span><i class="opstra-mini-oi call" style="width:' + cOiPct + '%"></i>' : '-') + '</td>' +
            '<td class="opstra-td-strike"><strong>' + k + '</strong></td>' +
            '<td class="opstra-drawer-ltp">' + (pe ? '<span>' + trimZero(pe.close, 2) + '</span><i class="opstra-mini-oi put" style="width:' + pOiPct + '%"></i>' : '-') + '</td>' +
            '<td>' + (gPe.g ? trimZero(gPe.g.delta * 100, 2) + 'Δ' : '-') + '</td>' +
            '<td class="opstra-drawer-act">' +
            '<button type="button" class="opstra-mini-bs opstra-mini-b' + (peSel === 1 ? ' active' : '') + '" data-dkey="' + peKey + '" data-dquote="' + peIdx + '" data-dside="1" ' + (!pe ? 'disabled' : '') + '>B</button>' +
            '<button type="button" class="opstra-mini-bs opstra-mini-s' + (peSel === -1 ? ' active' : '') + '" data-dkey="' + peKey + '" data-dquote="' + peIdx + '" data-dside="-1" ' + (!pe ? 'disabled' : '') + '>S</button>' +
            '</td>' +
            '</tr>'
          );
        }).join('');
      }

      function render() {
        if (!s || !d) return;
        const exch = fnoExch();
        const all = d.byFrame.get(s.symbol + '|' + s.cursor) || [];
        const frameExps = [...new Set(all.filter(q => q.type !== 'FUT').map(q => q.expiry))].sort();
        const loadedExpiries = frameExps.length ? frameExps : [...new Set(d.contracts.filter(q => q.symbol === s.symbol && q.type !== 'FUT').map(q => q.expiry))].sort();
        if (!loadedExpiries.includes(viewExpiry)) viewExpiry = pickDefaultLoadedExpiry(loadedExpiries, s.cursor);
        chainRows = all.filter(q => q.expiry === viewExpiry);

        const spot = d.spots.get(s.symbol + '|' + s.cursor);
        const future = currentFuture();
        const atmInfo = computeAtmSummary(spot, future);
        const v = P.valuation(d, s);
        const a = analysis(atmInfo.atmIvPct);
        const frames = P.frames(d, s);
        const base = resolution();

        const instMeta = activeInstrumentMeta(s.symbol, exch);
        const lotVal = chainRows[0]?.lotSize || future?.lotSize || instMeta?.lotSize || null;
        if (el('symbol-select')) {
          el('symbol-select').innerHTML = instrumentOptions(s.symbol, exch);
          el('symbol-select').disabled = loading;
        }
        if (el('symbol-search') && !comboOpen) {
          el('symbol-search').value = s.symbol;
          el('symbol-search').disabled = loading;
        }

        renderExpirySelectOnly();

        el('val-spot').textContent = Number.isFinite(spot) ? trimZero(spot, 2) : (Number.isFinite(future?.close) ? trimZero(future.close, 2) : '—');
        el('val-future').textContent = el('chain-fut-price').textContent = Number.isFinite(future?.close) ? trimZero(future.close, 2) : '—';
        el('val-lot').textContent = lotVal ? String(lotVal) : '—';
        el('val-iv').textContent = Number.isFinite(atmInfo.atmIvPct) ? trimZero(atmInfo.atmIvPct, 2) : '—';
        el('btn-iv-chart').textContent = s.symbol + ' IV Chart';
        el('chart-title').textContent = s.symbol;

        // Exact Opstra DD-MM-YYYY Date Inputs (always showing active cursor date & active payoff date!)
        const activeDateIso = s.cursor.slice(0, 10);
        const activePayoffIso = payoffDate || a.expiry || viewExpiry || activeDateIso;
        el('start-date').value = isoToDDMMYYYY(activeDateIso);
        el('start-date').dataset.iso = activeDateIso;
        el('payoff-date').value = isoToDDMMYYYY(activePayoffIso);
        el('payoff-date').dataset.iso = activePayoffIso;
        if (activeCalendar) renderCalendarPopover();

        el('sim-clock').textContent = formatOpstraClock(s.cursor);
        el('chain-title').textContent = (viewExpiry ? isoToOpstraExpiry(viewExpiry) : s.symbol) + ' - Option Chain';

        const isDailyOnly = d.kind === 'daily' || d.metadata?.resolution === 'daily close' || !hasGenuineSubdayBars(d, s);
        const effTf = isDailyOnly ? 1440 : activeTimeframe;
        const playback = root.IWSMSimulatorPlayback.describe({ kind: isDailyOnly ? 'daily' : d.kind, frames, cursor: s.cursor, exchange: exch, base, activeTimeframe: effTf });

        el('timeframe').value = String([1, 5, 15, 30, 1440].includes(effTf) ? effTf : 5);
        el('timeframe').disabled = false;
        el('speed').disabled = false;

        const uniqueDays = new Set(frames.map(t => t.slice(0, 10)));
        const curDayForBtn = s.cursor.slice(0, 10);
        const capFwdDay = viewExpiry && viewExpiry >= curDayForBtn ? (viewExpiry < todayIST() ? viewExpiry : todayIST()) : todayIST();
        const canExtendFwd = curDayForBtn < capFwdDay;
        const canExtendBack = curDayForBtn > '2021-10-19';
        const isHistStockDaily = isDailyOnly && curDayForBtn < defaultMinuteStartIST(todayIST()) && !['NIFTY', 'BANKNIFTY', 'SENSEX'].includes(s.symbol);
        host.querySelectorAll('[data-mins]').forEach(b => {
          const n = +b.dataset.mins, amount = Math.abs(n);
          const needsIntradayUpgrade = amount !== 1440 && !hasGenuineSubdayBars(d, s);
          const canExtend = n < 0 ? canExtendBack : canExtendFwd;
          const canDayUpgrade = amount === 1440 && uniqueDays.size < 2 && canExtend;
          const atBoundary = !needsIntradayUpgrade && !canDayUpgrade && !canExtend && frames.length >= 1 && (n < 0 ? s.cursor === frames[0] : s.cursor === frames.at(-1));
          const finerThanSource = !needsIntradayUpgrade && d.kind === 'intraday' && frames.length >= 2 && amount !== 1440 && amount < base;
          const noHistMinutes = amount !== 1440 && isHistStockDaily;
          b.disabled = atBoundary || finerThanSource || noHistMinutes;
          b.title = noHistMinutes ? 'Historical 1-minute bars unavailable for this stock date — use 1 DAY step' : '';
          b.setAttribute('aria-label', (n < 0 ? 'Back ' : 'Forward ') + (amount === 1440 ? '1 day' : amount + ' minutes'));
        });
        el('btn-play').disabled = !playback.canPlay;
        if (!timer) el('btn-play').textContent = playback.restart ? '↻ REPLAY' : '▶ PLAY';
        el('btn-fut-buy').disabled = el('btn-fut-sell').disabled = !future;
        if (el('basis-toggle')) {
          el('basis-toggle').disabled = !future;
          if (!future && basis === 'future') {
            basis = 'spot';
            el('basis-toggle').checked = false;
          }
        }

        const hasPositions = v.positions.length > 0;
        const midSec = el('middle-section');
        if (midSec) midSec.hidden = !hasPositions;
        if (!hasPositions) {
          if (el('positions-list')) el('positions-list').innerHTML = '';
          if (el('pos-delta')) el('pos-delta').textContent = '—';
          if (el('pos-theta')) el('pos-theta').textContent = '—';
          if (el('pos-gamma')) el('pos-gamma').textContent = '—';
          if (el('pos-vega')) el('pos-vega').textContent = '—';
          if (el('metric-totalpnl')) { el('metric-totalpnl').textContent = '₹ 0'; el('metric-totalpnl').className = ''; }
          if (el('strip-pnl')) { el('strip-pnl').textContent = '₹ 0'; el('strip-pnl').className = ''; }
          if (s.events?.length && s.events[0]?.at && s.cursor < s.events[0].at && !el('status')?.classList.contains('is-error')) {
            msg('Clock (' + formatOpstraClock(s.cursor) + ') is earlier than your first trade entry (' + formatOpstraClock(s.events[0].at) + ') — step forward to inspect open positions.');
          }
        }

        if (hasPositions) {
          el('positions-list').innerHTML = v.positions.map((p, i) => {
            const lots = p.closed ? p.lots : p.remainingLots;
            const pnlVal = p.closed ? p.realized : ((p.pnl ?? 0) + (p.realized ?? 0));
            const pnlCls = (pnlVal ?? 0) > 0.005 ? 'opstra-val-gain' : (pnlVal ?? 0) < -0.005 ? 'opstra-val-loss' : '';
            const sideChip = '<span class="opstra-leg-badge ' + (p.side === 1 ? 'is-buy' : 'is-sell') + '">' + (p.side === 1 ? 'B' : 'S') + '</span>';
            const label = lots + 'x ' + isoToOpstraExpiry(p.expiry) + ' ' + (p.type === 'FUT' ? 'FUTURES' : p.strike + p.type);
            const dotCls = p.closed ? 'opstra-dot-toggle is-closed' : (p.enabled !== false ? 'opstra-dot-toggle is-on' : 'opstra-dot-toggle');
            const dotTitle = p.closed ? 'Position Closed' : (p.enabled !== false ? 'Position Open (click to exclude)' : 'Excluded (click to include)');
            return (
              '<div class="opstra-position-row' + (p.enabled === false ? ' is-excluded' : '') + (p.closed ? ' is-closed' : '') + '">' +
              '<div class="opstra-pos-text">' +
              sideChip +
              '<span class="opstra-pos-name">' + esc(label) + '</span>' +
              ' - ₹ ' + trimZero(p.entry, 2) + ' ' +
              '<span class="opstra-pos-pnl ' + pnlCls + '">(' + trimZero(pnlVal ?? 0, 0) + ')</span>' +
              '</div>' +
              '<div class="opstra-pos-actions">' +
              '<button type="button" class="' + dotCls + '" data-position="' + i + '" data-act="toggle" title="' + dotTitle + '" aria-label="Status ' + esc(label) + '"' + (p.closed ? ' disabled' : '') + '>●</button>' +
              '<button type="button" class="opstra-act-icon opstra-act-edit" data-position="' + i + '" data-act="edit" title="Edit Position" aria-label="Edit ' + esc(label) + '"' + (p.closed ? ' disabled' : '') + '>' + ICON_EDIT + '</button>' +
              '<button type="button" class="opstra-act-icon opstra-act-flip" data-position="' + i + '" data-act="reverse" title="Flip Position" aria-label="Flip ' + esc(label) + '"' + (p.closed ? ' disabled' : '') + '>' + ICON_FLIP + '</button>' +
              '<button type="button" class="opstra-act-icon opstra-act-exit" data-position="' + i + '" data-act="risk" title="Exit Position" aria-label="Exit ' + esc(label) + '"' + (p.closed ? ' disabled' : '') + '>' + ICON_EXIT + '</button>' +
              '<button type="button" class="opstra-act-icon opstra-act-del" data-position="' + i + '" data-act="remove" title="Delete Position" aria-label="Delete ' + esc(label) + '">' + ICON_TRASH + '</button>' +
              '</div>' +
              '</div>'
            );
          }).join('');

          const risk = a.risk, mixedEst = a.mixedExpiryEstimate;
          const beDigits = (Number.isFinite(spot) && spot < 100) ? 2 : 1;
          if (risk?.available) {
            el('metric-maxprofit').textContent = moneySigned(risk.maxProfit);
            el('metric-maxprofit').className = risk.maxProfit > 0 ? 'opstra-val-gain' : '';
            el('metric-maxloss').textContent = risk.maxLoss === Infinity ? '₹ Undefined' : moneySigned(risk.maxLoss ? -Math.abs(risk.maxLoss) : 0);
            el('metric-maxloss').className = risk.maxLoss > 0 && risk.maxLoss !== Infinity ? 'opstra-val-loss' : '';
            el('metric-breakevens').textContent = risk.breaks?.length ? risk.breaks.map(x => Number(x).toFixed(beDigits)).join(' - ') : '—';
          } else if (mixedEst) {
            el('metric-maxprofit').textContent = moneySigned(mixedEst.maxProfit);
            el('metric-maxprofit').className = mixedEst.maxProfit > 0 ? 'opstra-val-gain' : '';
            el('metric-maxloss').textContent = mixedEst.maxLoss === Infinity ? '₹ Undefined' : moneySigned(-Math.abs(mixedEst.maxLoss));
            el('metric-maxloss').className = mixedEst.maxLoss > 0 && mixedEst.maxLoss !== Infinity ? 'opstra-val-loss' : '';
            el('metric-breakevens').textContent = mixedEst.breaks?.length ? mixedEst.breaks.map(x => Number(x).toFixed(beDigits)).join(' - ') : '—';
          } else {
            el('metric-maxprofit').textContent = '—';
            el('metric-maxloss').textContent = '—';
            el('metric-breakevens').textContent = '—';
          }
          const grossTotalPnl = v.realized + v.unrealized;
          el('metric-totalpnl').textContent = moneySigned(grossTotalPnl);
          el('strip-pnl').textContent = moneySigned(grossTotalPnl);
          const pnlClr = grossTotalPnl > 0.005 ? 'opstra-val-gain' : grossTotalPnl < -0.005 ? 'opstra-val-loss' : '';
          el('metric-totalpnl').className = pnlClr;
          el('strip-pnl').className = pnlClr;

          const dispTotals = computeDisplayTotals(a, v);
          el('pos-delta').textContent = dispTotals ? numFixed(dispTotals.delta, 2) : '—';
          el('pos-theta').textContent = dispTotals ? numFixed(dispTotals.theta, 2) : '—';
          el('pos-gamma').textContent = dispTotals ? numFixed(dispTotals.gamma, 2) : '—';
          el('pos-vega').textContent = dispTotals ? numFixed(dispTotals.vega, 2) : '—';

          renderChart(a, v);
        }

        // Option Chain (Exact 11 Columns)
        const cursorDay = s.cursor.slice(0, 10);
        const curStrikes = [...new Set(chainRows.filter(q => q.type !== 'FUT').map(q => q.strike))].sort((x, y) => x - y);
        const sameDayStrikes = chainRows.some(q => q.type !== 'FUT')
          ? [...new Set(d.contracts.filter(q => q.symbol === s.symbol && q.expiry === viewExpiry && q.type !== 'FUT' && String(q.timestamp || q.date || '').slice(0, 10) === cursorDay).map(q => q.strike))].sort((x, y) => x - y)
          : [];
        const allStrikes = sameDayStrikes.length ? sameDayStrikes : curStrikes;

        const refForChain = Number.isFinite(spot) && spot > 0 ? spot : future?.close;
        const useFutForChain = !(Number.isFinite(spot) && spot > 0) && Number.isFinite(future?.close);
        const maxCallOi = Math.max(0, ...chainRows.filter(q => q.type === 'CE' && Number.isFinite(q.oi)).map(q => q.oi));
        const maxPutOi = Math.max(0, ...chainRows.filter(q => q.type === 'PE' && Number.isFinite(q.oi)).map(q => q.oi));

        const totalRows = allStrikes.length;
        const perPage = chainPageSize === 'all' ? Math.max(1, totalRows) : Math.max(1, Number(chainPageSize) || 50);
        const totalPages = Math.max(1, Math.ceil(totalRows / perPage));
        if (chainPage > totalPages) chainPage = totalPages;
        if (chainPage < 1) chainPage = 1;
        const startIdx = (chainPage - 1) * perPage;
        const pageStrikes = allStrikes.slice(startIdx, startIdx + perPage);

        const pageInfo = el('chain-page-info');
        if (pageInfo) pageInfo.textContent = totalRows ? (startIdx + 1) + '-' + Math.min(totalRows, startIdx + pageStrikes.length) + ' of ' + totalRows : '0-0 of 0';
        if (el('chain-prev')) el('chain-prev').disabled = chainPage <= 1;
        if (el('chain-next')) el('chain-next').disabled = chainPage >= totalPages;

        function actionCell(q, sideType) {
          const isCall = sideType === 'CE';
          if (!q || !(q.close > 0)) return '<td class="opstra-td-act"><button type="button" class="opstra-btn-buysell is-disabled" disabled>BUY/SELL</button></td>';
          const idx = chainRows.indexOf(q);
          const dis = q.volume === 0 ? 'disabled title="Zero volume at this timestamp"' : '';
          return '<td class="opstra-td-act"><button type="button" class="opstra-btn-buysell ' + (isCall ? 'opstra-btn-call' : 'opstra-btn-put') + '" data-quote="' + idx + '" ' + dis + ' aria-label="Buy or Sell ' + q.strike + ' ' + sideType + '">BUY/SELL</button></td>';
        }

        el('chain-body').innerHTML = pageStrikes.length
          ? pageStrikes.map(k => {
              const ce = chainRows.find(q => q.type === 'CE' && q.strike === k);
              const pe = chainRows.find(q => q.type === 'PE' && q.strike === k);
              const gCe = ce ? greeks(ce, refForChain, useFutForChain) : { iv: null, g: null };
              const gPe = pe ? greeks(pe, refForChain, useFutForChain) : { iv: null, g: null };
              const isAtm = atmInfo.atmStrike === k;
              const isMaxCallOi = maxCallOi > 0 && ce && ce.oi === maxCallOi;
              const isMaxPutOi = maxPutOi > 0 && pe && pe.oi === maxPutOi;
              const ceDeltaTxt = gCe.g ? trimZero(gCe.g.delta * 100, 2) + ' Δ' : '-';
              const peDeltaTxt = gPe.g ? trimZero(gPe.g.delta * 100, 2) + ' Δ' : '-';
              return (
                '<tr' + (isAtm ? ' class="opstra-row-atm"' : '') + '>' +
                actionCell(ce, 'CE') +
                '<td class="opstra-td-oi' + (isMaxCallOi ? ' opstra-max-call-oi' : '') + '">' + (ce && Number.isFinite(ce.oi) ? numUs(ce.oi, 0) : '-') + '</td>' +
                '<td class="opstra-td-ltp">' + (ce ? trimZero(ce.close, 2) : '-') + '</td>' +
                '<td class="opstra-td-iv">' + (gCe.iv === null ? '-' : trimZero(gCe.iv * 100, 2)) + '</td>' +
                '<td class="opstra-td-delta">' + ceDeltaTxt + '</td>' +
                '<td class="opstra-td-strike"><strong>' + k + '</strong></td>' +
                '<td class="opstra-td-delta">' + peDeltaTxt + '</td>' +
                '<td class="opstra-td-iv">' + (gPe.iv === null ? '-' : trimZero(gPe.iv * 100, 2)) + '</td>' +
                '<td class="opstra-td-ltp">' + (pe ? trimZero(pe.close, 2) : '-') + '</td>' +
                '<td class="opstra-td-oi' + (isMaxPutOi ? ' opstra-max-put-oi' : '') + '">' + (pe && Number.isFinite(pe.oi) ? numUs(pe.oi, 0) : '-') + '</td>' +
                actionCell(pe, 'PE') +
                '</tr>'
              );
            }).join('')
          : '<tr><td colspan="11" class="opstra-empty">No option quotes available for ' + esc(viewExpiry ? isoToOpstraExpiry(viewExpiry) : s.symbol) + ' on ' + esc(isoToDDMMYYYY(activeDateIso)) + '.</td></tr>';

        const chainContextKey = (s.symbol || '') + '|' + (viewExpiry || '') + '|' + chainPageSize + '|' + chainPage;
        if (host.dataset.centeredChainKey !== chainContextKey) {
          if (centerAtmRowInScroll(false)) {
            host.dataset.centeredChainKey = chainContextKey;
          }
        }

        renderDrawer(allStrikes, spot, future, atmInfo.atmStrike, refForChain, useFutForChain, Math.max(1, maxCallOi), Math.max(1, maxPutOi));
      }

      function centerAtmRowInScroll(smooth = false) {
        const scroller = el('chain-scroll');
        const atmRow = scroller && scroller.querySelector('.opstra-row-atm');
        if (!scroller || !atmRow || scroller.clientHeight < 60 || scroller.scrollHeight <= scroller.clientHeight) return false;
        const headH = scroller.querySelector('thead')?.offsetHeight || 40;
        const visibleBodyH = Math.max(80, scroller.clientHeight - headH);
        const targetTop = Math.max(0, atmRow.offsetTop - headH - visibleBodyH / 2 + atmRow.offsetHeight / 2);
        if (smooth && typeof scroller.scrollTo === 'function') scroller.scrollTo({ top: targetTop, behavior: 'smooth' });
        else scroller.scrollTop = targetTop;
        return true;
      }

      window.addEventListener('hashchange', () => {
        if (location.hash === '#options-simulator') {
          requestAnimationFrame(() => {
            if (centerAtmRowInScroll(false)) {
              host.dataset.centeredChainKey = (s.symbol || '') + '|' + (s.viewExpiry || s.expiry || '') + '|' + chainPageSize + '|' + chainPage;
            }
          });
        }
      });

      function editAtCursor() {
        if (s.cursor < s.frontier) s = P.branch(d, s);
      }

      function addLegOrder(q, side, lots, customEntryPrice) {
        if (!q) throw Error('Exact contract quote unavailable at this timestamp.');
        editAtCursor();
        const useCustom = customEntryPrice !== undefined && customEntryPrice !== null && customEntryPrice !== '' && Math.abs(Number(customEntryPrice) - q.close) > 1e-6;
        const next = P.order(d, s, {
          type: q.type,
          expiry: q.expiry,
          strike: q.strike,
          side,
          lots,
          orderType: 'market',
          ...(useCustom ? { entryPrice: Number(customEntryPrice) } : {}),
        });
        const last = P.valuation(d, next).orders.at(-1);
        if (last.status === 'rejected') { change(next); throw Error(last.reason); }
        // Exact Opstra behavior: adding a position aligns Pay-off Date to that position's expiry date!
        if (q.expiry) payoffDate = q.expiry;
        change(next);
      }

      // Exact Opstra Add Position Modal (step_77_shot_1_opstra_infy_add_position_modal.png)
      function ticket(q, side = 1) {
        if (!q) throw Error('Exact quote unavailable.');
        const dom = dialog(
          'Add Position',
          '<p class="opstra-ticket-sub"><strong>' + esc(s.symbol + ' ' + isoToOpstraExpiry(q.expiry) + ' ' + (q.type === 'FUT' ? 'FUT' : q.strike + q.type)) + '</strong></p>' +
            '<form class="opstra-simple-ticket">' +
            '<label class="opstra-outlined-field"><span>Enter Entry Price</span><input name="premium" type="number" min="0" step="0.01" value="' + q.close + '" required></label>' +
            '<div class="opstra-ticket-row">' +
            '<div class="opstra-side-seg">' +
            '<button type="button" data-side="1">BUY</button>' +
            '<button type="button" data-side="-1">SELL</button>' +
            '</div>' +
            '<div class="opstra-stepper">' +
            '<button type="button" data-lots="-1" aria-label="Decrease lots">−</button>' +
            '<input name="lots" type="number" min="1" max="1000" aria-label="Lot quantity" value="' + esc(el('chain-lots').value) + '" required>' +
            '<button type="button" data-lots="1" aria-label="Increase lots">+</button>' +
            '</div>' +
            '</div>' +
            '<button type="submit" class="opstra-ticket-submit">ADD POSITION</button>' +
            '</form>'
        );
        const f = dom.querySelector('form');
        function choose(n) {
          side = n;
          f.querySelectorAll('[data-side]').forEach(b => {
            b.classList.toggle('selected', +b.dataset.side === side);
            b.setAttribute('aria-pressed', String(+b.dataset.side === side));
          });
        }
        choose(side);
        f.onclick = e => {
          if (e.target.dataset.side) choose(+e.target.dataset.side);
          if (e.target.dataset.lots) f.elements.lots.value = Math.max(1, Math.min(1000, +f.elements.lots.value + +e.target.dataset.lots));
        };
        f.onsubmit = guard(e => {
          e.preventDefault();
          addLegOrder(q, side, +f.elements.lots.value, +f.elements.premium.value);
          close();
        });
      }

      // Exact Opstra Edit Position Modal (step_104_shot_2_opstra_edit_position_modal.png)
      function editLegDialog(p) {
        let side = p.side;
        const availOpts = (d.byFrame.get(s.symbol + '|' + s.cursor) || [])
          .filter(q => q.expiry === p.expiry && (p.type === 'FUT' ? q.type === 'FUT' : q.type !== 'FUT') && q.close > 0)
          .sort((a, b) => a.strike - b.strike || a.type.localeCompare(b.type));
        const optChoices = availOpts.length ? availOpts : [{ type: p.type, strike: p.strike, close: p.entry }];
        const curKey = p.type + '|' + (p.type === 'FUT' ? 0 : p.strike);

        const dom = dialog(
          'Edit Position',
          '<form class="opstra-edit-form">' +
            '<div class="opstra-edit-top">' +
            '<div class="opstra-side-seg">' +
            '<button type="button" data-side="1">BUY</button>' +
            '<button type="button" data-side="-1">SELL</button>' +
            '</div>' +
            '<strong>' + esc(s.symbol + ' ' + isoToOpstraExpiry(p.expiry) + ' ' + (p.type === 'FUT' ? 'FUT' : p.strike + ' ' + p.type)) + '</strong>' +
            '</div>' +
            '<label class="opstra-underline-field"><span>Select Option Strike and Option type</span>' +
            '<select name="contract">' +
            optChoices.map(q => {
              const k = q.type + '|' + (q.type === 'FUT' ? 0 : q.strike);
              const lbl = q.type === 'FUT' ? 'FUT' : q.strike + ' ' + q.type;
              return '<option value="' + esc(k) + '" ' + (k === curKey ? 'selected' : '') + '>' + esc(lbl) + '</option>';
            }).join('') +
            '</select></label>' +
            '<div class="opstra-edit-lots-wrap"><span>Lot Qty:</span>' +
            '<div class="opstra-stepper">' +
            '<button type="button" data-lots="-1" aria-label="Decrease lots">−</button>' +
            '<input name="lots" type="number" min="1" max="1000" value="' + p.remainingLots + '" required>' +
            '<button type="button" data-lots="1" aria-label="Increase lots">+</button>' +
            '</div></div>' +
            '<label class="opstra-underline-field"><input name="entryPrice" type="number" min="0" step="0.01" value="' + p.entry + '" required><span>Modify Entry Price</span></label>' +
            '<label class="opstra-underline-field"><input name="exitPrice" type="number" min="0" step="0.01" value="" placeholder="Leave empty to stay open"><span>Enter Exit Price</span></label>' +
            '<div class="opstra-edit-foot">' +
            '<button type="submit">MODIFY POSITION</button>' +
            '<button type="button" class="opstra-btn-close-red" data-close-modal="1">CLOSE</button>' +
            '</div>' +
            '</form>'
        );
        const f = dom.querySelector('form');
        function choose(n) {
          side = n;
          f.querySelectorAll('[data-side]').forEach(b => {
            b.classList.toggle('selected', +b.dataset.side === side);
            b.setAttribute('aria-pressed', String(+b.dataset.side === side));
          });
        }
        choose(side);
        f.onclick = e => {
          if (e.target.dataset.side) choose(+e.target.dataset.side);
          if (e.target.dataset.lots) f.elements.lots.value = Math.max(1, Math.min(1000, +f.elements.lots.value + +e.target.dataset.lots));
          if (e.target.dataset.closeModal) close();
        };
        f.elements.contract.onchange = () => {
          const [tp, st] = f.elements.contract.value.split('|');
          const q = d.records.get([s.symbol, s.cursor, p.expiry, tp, +st].join('|'));
          if (q) f.elements.entryPrice.value = q.close;
        };
        f.onsubmit = guard(e => {
          e.preventDefault();
          editAtCursor();
          const [tp, st] = f.elements.contract.value.split('|');
          let nextState = P.modify(d, s, p.id, {
            side,
            type: tp,
            expiry: p.expiry,
            strike: tp === 'FUT' ? 0 : +st,
            lots: +f.elements.lots.value,
            entryPrice: +f.elements.entryPrice.value,
          });
          const rawExit = String(f.elements.exitPrice?.value ?? '').trim();
          if (rawExit !== '' && Number.isFinite(Number(rawExit)) && Number(rawExit) >= 0) {
            nextState = P.exit(d, nextState, p.id, +f.elements.lots.value, Number(rawExit));
          }
          change(nextState);
          close();
        });
      }

      // Exact Opstra EXIT POSITION Modal (step_116_shot_1_opstra_exit_position_modal.png)
      function riskDialog(p) {
        const oppBadge = p.side === 1 ? '<span class="opstra-opp-badge sell">SELL</span>' : '<span class="opstra-opp-badge buy">BUY</span>';
        const dom = dialog(
          'EXIT POSITION',
          '<form class="opstra-exit-form">' +
            '<div class="opstra-exit-title-row">' + oppBadge + ' <strong>' + esc(s.symbol + ' ' + isoToOpstraExpiry(p.expiry) + ' ' + (p.type === 'FUT' ? 'FUT' : p.strike + p.type)) + '</strong></div>' +
            '<div class="opstra-exit-grid">' +
            '<label class="opstra-outlined-field"><span>ENTRY PRICE</span><input type="text" value="' + trimZero(p.entry, 2) + '" readonly></label>' +
            '<label class="opstra-outlined-field"><span>CURRENT NO. OF LOTS</span><input type="text" value="' + p.remainingLots + '" readonly></label>' +
            '<label class="opstra-outlined-field"><span>EXIT PRICE</span><input name="exitPrice" type="number" min="0" step="0.01" value="' + (Number.isFinite(p.mark) ? p.mark : '') + '" required></label>' +
            '<div class="opstra-exit-lots"><small>NO. OF LOTS TO EXIT</small><div class="opstra-stepper">' +
            '<button type="button" data-lots="-1" aria-label="Decrease exit lots">−</button>' +
            '<input name="lots" type="number" min="1" max="' + p.remainingLots + '" value="' + p.remainingLots + '" required>' +
            '<button type="button" data-lots="1" aria-label="Increase exit lots">+</button>' +
            '</div></div>' +
            '</div>' +
            '<div class="opstra-exit-foot">' +
            '<span class="opstra-exit-ltp">LTP: ' + trimZero(p.mark, 2) + '</span>' +
            '<button name="exit" type="submit" class="opstra-btn-outline">EXIT</button>' +
            '</div>' +
            '<details class="opstra-sl-details"><summary>Stop-Loss / Target Rules (optional)</summary>' +
            '<div class="opstra-fields">' +
            '<label>Stop-Loss<input name="stopLoss" type="number" min="0" step="any" value="' + (p.risk.stopLoss ?? '') + '"></label>' +
            '<label>Target<input name="target" type="number" min="0" step="any" value="' + (p.risk.target ?? '') + '"></label>' +
            '</div>' +
            '<button name="risk" type="submit">SAVE SL / TARGET</button>' +
            '</details>' +
            '</form>'
        );
        const f = dom.querySelector('form');
        f.onclick = e => {
          if (e.target.dataset.lots) {
            f.elements.lots.value = Math.max(1, Math.min(p.remainingLots, +f.elements.lots.value + +e.target.dataset.lots));
          }
        };
        f.onsubmit = guard(e => {
          e.preventDefault();
          editAtCursor();
          if (e.submitter?.name === 'risk') {
            change(P.risk(d, s, p.id, {
              stopLoss: f.elements.stopLoss.value === '' ? null : +f.elements.stopLoss.value,
              target: f.elements.target.value === '' ? null : +f.elements.target.value,
              trailing: p.risk.trailing ?? null,
            }));
          } else {
            const customEx = f.elements.exitPrice.value !== '' ? +f.elements.exitPrice.value : undefined;
            change(P.exit(d, s, p.id, +f.elements.lots.value, customEx));
          }
          close();
        });
      }

      async function refreshPayoffAndQuotes(silent = false) {
        if (refreshInFlight || loading || extendInFlight || !s) return { skipped: true };
        if (silent) {
          if (host.hidden || timer || activeCalendar || comboOpen || modal) return { skipped: true };
          // Never overwrite a loaded multi-frame 1-minute replay with a 1-frame live snapshot!
          if (hasGenuineSubdayBars(d, s)) return { skipped: true };
          const isLiveView = Boolean(d?.metadata?.quoteTiming?.startsWith('Snapshot'));
          if (!isLiveView) return { skipped: true };
          const ae = document.activeElement;
          if (ae && host.contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) return { skipped: true };
        }
        refreshInFlight = true;
        const startGen = generation, startSwitch = switchSeq;
        try {
          if (d?.metadata?.quoteTiming?.startsWith('Snapshot') && !hasGenuineSubdayBars(d, s)) {
            const exch = fnoExch(), code = isoToBrokerCode(viewExpiry);
            if (code) {
              const snap = await brokerApi('snapshot?' + new URLSearchParams({ underlying: s.symbol, expiry: code, exch }));
              if (loading || startGen !== generation || startSwitch !== switchSeq) return { skipped: true };
              if (snap?.dataset) {
                adopt(snap.dataset, null, null, true, true);
                return { source: 'Live Simulator Feed', quoteStamp: String(snap.dataset.asOf || todayIST()), live: true };
              }
            }
          }
          if (!silent) render();
          return { skipped: silent };
        } catch {
          if (!silent) render();
          return { skipped: true };
        } finally {
          refreshInFlight = false;
        }
      }

      function renderIvAnalyticsModal() {
        const sym = s?.symbol || 'NIFTY';
        if (root.IWSMIvChart?.open) {
          root.IWSMIvChart.open(sym, 'options-simulator');
        } else {
          root.location.hash = '#iv-chart/' + encodeURIComponent(sym);
        }
      }

      function newSimulation(preferred) {
        // Exact Opstra behavior: + NEW SIMULATION resets simulation immediately (clears positions, resets timestamp & recording state).
        if (s && d && !preferred) {
          pause();
          if (P.valuation(d, s).positions.length > 0) persist();
          recording = false;
          recordedSimName = '';
          if (el('btn-record')) {
            el('btn-record').classList.remove('recording');
            el('btn-record').innerHTML = '<span class="opstra-dot-red">●</span> RECORD SIMULATION';
            el('btn-record').setAttribute('aria-pressed', 'false');
          }
          const fresh = P.create(d, { symbol: s.symbol, start: s.start, end: s.end, ...s.settings });
          payoffDate = viewExpiry || '';
          host.dataset.centeredChainKey = '';
          change(fresh);
          msg('Started new simulation for ' + s.symbol + ' at ' + formatOpstraClock(fresh.cursor) + '.');
          return;
        }
        manualLoadSeq++;
        generation++;
        pause();
        const selected = instrumentChoice(preferred || fnoExch() + '|' + (s?.symbol || 'NIFTY'));
        const now = todayIST(), day = defaultMinuteStartIST(now);
        const dom = dialog(
          'New Simulation',
          '<form>' +
            '<div class="opstra-fields">' +
            '<label>Index / Stock<select name="symbol" required>' + instrumentOptions(selected.symbol, selected.exchange) + '</select></label>' +
            '<label>Start Date<input name="start" type="date" value="' + day + '" max="' + now + '" required></label>' +
            '<label>End Date<input name="end" type="date" value="' + now + '" max="' + now + '" required></label>' +
            '<label class="broker-expiry">Expiry<select name="expiry"></select></label>' +
            '</div>' +
            '<p class="opstra-dialog-status" role="status"></p>' +
            '<button type="submit">START SIMULATION</button>' +
            '</form>'
        );
        const f = dom.querySelector('form'), note = dom.querySelector('[role=status]');
        let request = 0, archiveFallbackOnly = false, parquetMinuteAvailable = false;

        async function loadModalExpiries() {
          const n = ++request, choice = instrumentChoice(f.elements.symbol.value);
          const startVal = f.elements.start.value, endVal = f.elements.end.value;
          archiveFallbackOnly = false; parquetMinuteAvailable = false;
          f.querySelector('.broker-expiry').hidden = false;
          f.elements.expiry.innerHTML = '';
          f.querySelector('[type=submit]').disabled = true;
          if (!startVal || !endVal || startVal > now || endVal > now || startVal > endVal) {
            note.textContent = 'Select valid Start and End dates (on or before ' + isoToDDMMYYYY(now) + ').';
            return;
          }
          note.textContent = 'Loading ' + choice.symbol + ' expiries…';
          try {
            const j = await brokerApi('expiries?' + new URLSearchParams({ underlying: choice.symbol, exch: choice.exchange, start: startVal, end: endVal }));
            if (n !== request || !f.isConnected) return;
            f.elements.expiry.innerHTML = (j.expiries || []).map(code => '<option value="' + esc(code) + '">' + esc(isoToOpstraExpiry(brokerCodeToIso(code)) || code) + '</option>').join('');
            if (!j.expiries?.length) {
              if (choice.exchange === 'nse_fo') {
                archiveFallbackOnly = true;
                f.querySelector('.broker-expiry').hidden = true;
                note.textContent = 'Historical option chain archive ready.';
                f.querySelector('[type=submit]').disabled = false;
                return;
              }
              note.textContent = 'No option contracts found for ' + choice.symbol + ' in this date range.';
              return;
            }
            parquetMinuteAvailable = Boolean(j.parquetMinuteAvailable);
            if (j.historicalOnly && !parquetMinuteAvailable && choice.exchange === 'nse_fo') archiveFallbackOnly = true;
            note.textContent = 'Ready to start simulation.';
            f.querySelector('[type=submit]').disabled = false;
          } catch (e) {
            if (n !== request) return;
            if (choice.exchange === 'nse_fo') {
              archiveFallbackOnly = true;
              f.querySelector('.broker-expiry').hidden = true;
              note.textContent = 'Historical option chain archive ready.';
              f.querySelector('[type=submit]').disabled = false;
              return;
            }
            note.textContent = e.message;
          }
        }
        f.elements.symbol.onchange = loadModalExpiries;
        f.elements.start.onchange = loadModalExpiries;
        f.elements.end.onchange = loadModalExpiries;
        loadModalExpiries();

        f.onsubmit = guard(async e => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(f)), choice = instrumentChoice(values.symbol);
          userPinnedHistoricalDate = values.start < defaultMinuteStartIST(now);
          const spanDays = (Date.parse(values.end) - Date.parse(values.start)) / 86400000;
          const submitBtn = f.querySelector('[type=submit]');
          submitBtn.disabled = true;
          note.textContent = 'Loading ' + choice.symbol + '…';
          try {
            if (archiveFallbackOnly || (!parquetMinuteAvailable && spanDays > 6 && choice.exchange === 'nse_fo')) {
              const win = resolveArchiveWindow(choice.symbol, values.start, values.end);
              try { await loadRecorded(choice.symbol, win.start, win.end, values.start); }
              catch { const lw = resolveArchiveWindow(choice.symbol); await loadRecorded(choice.symbol, lw.start, lw.end, values.start); }
              return;
            }
            const n = ++generation;
            const j = await brokerApi('replay?' + new URLSearchParams({
              underlying: choice.symbol,
              expiry: values.expiry || '',
              start: values.start,
              end: values.end,
              exch: choice.exchange,
            }));
            if (n !== generation) return;
            adopt(j.dataset, null, null, false, false, values.start);
            close();
          } catch (err) {
            if (choice.exchange === 'nse_fo') {
              try {
                const win = resolveArchiveWindow(choice.symbol, values.start, values.end);
                await loadRecorded(choice.symbol, win.start, win.end, values.start);
                return;
              } catch {}
            }
            note.textContent = err.message;
          } finally {
            if (f.isConnected && submitBtn) submitBtn.disabled = false;
          }
        });
      }

      async function switchInstrument(value) {
        if (!s || !d) return;
        const rawChoice = instrumentChoice(value), cursorDay = s.cursor.slice(0, 10);
        const choice = rawChoice.symbol === 'TATAMOTORS' ? { ...rawChoice, symbol: 'TMPV' } : rawChoice;
        const mySwitch = ++switchSeq;
        tfSwitchSeq++;
        expirySwitchSeq++;
        loading = true;
        if (el('symbol-search')) el('symbol-search').disabled = true;
        if (el('symbol-select')) el('symbol-select').disabled = true;
        pause();
        const isDifferentSymbol = choice.symbol !== s.symbol || choice.exchange !== fnoExch();
        if (isDifferentSymbol) {
          historicalExpiries = [];
          historicalExpKey = '';
          availableExpiries = [];
          expirySyncKey = '';
          chainRows = [];
          if (el('expiry-select')) el('expiry-select').innerHTML = '<option value="">Loading ' + esc(choice.symbol) + ' expiries…</option>';
          if (el('chain-body')) el('chain-body').innerHTML = '<tr><td colspan="11" class="opstra-empty">Loading ' + esc(choice.symbol) + ' option chain…</td></tr>';
        }
        msg('Loading ' + choice.symbol + ' option chain…', true);
        const request = ++generation;
        try {
          const now = todayIST(), defaultStart = defaultMinuteStartIST(now);
          // Preserve historical date ONLY if user explicitly picked a past date (< defaultStart)!
          const keepHistoricalDay = userPinnedHistoricalDate && cursorDay && cursorDay < defaultStart;
          let reqStart = keepHistoricalDay ? cursorDay : defaultStart;
          let reqEnd = keepHistoricalDay ? (addCalendarDays(cursorDay, 6) > now ? now : addCalendarDays(cursorDay, 6)) : now;

          let clampedNotice = '';
          if (choice.exchange === 'bse_fo') {
            try {
              const stBse = await brokerApi('market-status?' + new URLSearchParams({ underlying: choice.symbol, exch: 'bse_fo' }));
              const pqSym = stBse.parquetCoverage?.symbols?.[0];
              const pqEarliest = pqSym?.earliestDate;
              const pqLatest = pqSym?.latestDate;
              if (pqEarliest && reqStart < pqEarliest) {
                reqStart = pqEarliest;
                reqEnd = addCalendarDays(pqEarliest, 4);
                clampedNotice = choice.symbol + ' archive starts from ' + isoToDDMMYYYY(pqEarliest) + '; aligned to earliest available session.';
              } else if (!brokerAuth.connected && pqLatest && reqEnd > pqLatest) {
                reqEnd = pqLatest;
                reqStart = addCalendarDays(pqLatest, -2);
              }
            } catch {}
          }
          const exp = await brokerApi('expiries?' + new URLSearchParams({ underlying: choice.symbol, exch: choice.exchange, start: reqStart, end: reqEnd }));
          if (mySwitch !== switchSeq || request !== generation) return;
          if (Array.isArray(exp.expiryDetails)) for (const item of exp.expiryDetails) if (item.iso) brokerExpiryDetails[item.iso] = item;
          availableExpiries = [...new Set((exp.expiries || []).map(brokerCodeToIso).filter(Boolean))].sort();
          const selected = pickPreferredBrokerExpiry(exp, isDifferentSymbol ? '' : viewExpiry, reqStart);
          if (!selected) throw Error('No available expiry for ' + choice.symbol);
          let j;
          try {
            j = await brokerApi('replay?' + new URLSearchParams({ underlying: choice.symbol, exch: choice.exchange, expiry: selected, start: reqStart, end: reqEnd }));
          } catch (firstErr) {
            if ((reqStart === defaultStart && reqEnd === now) || (choice.exchange === 'bse_fo' && !brokerAuth.connected)) throw firstErr;
            j = await brokerApi('replay?' + new URLSearchParams({ underlying: choice.symbol, exch: choice.exchange, expiry: selected, start: defaultStart, end: now }));
          }
          if (mySwitch !== switchSeq || request !== generation) return;
          adopt(j.dataset, null, null, false, false, keepHistoricalDay ? reqStart : '');
          msg(clampedNotice);
        } catch (e) {
          if (mySwitch !== switchSeq || request !== generation) return;
          if (choice.exchange === 'bse_fo') {
            try {
              const st = await brokerApi('market-status?' + new URLSearchParams({ underlying: choice.symbol, exch: 'bse_fo' }));
              const pqSym = st.parquetCoverage?.symbols?.[0];
              if (pqSym?.latestDate) {
                const pqEnd = pqSym.latestDate, pqStart = addCalendarDays(pqEnd, -2);
                const expPq = await brokerApi('expiries?' + new URLSearchParams({ underlying: choice.symbol, exch: 'bse_fo', start: pqStart, end: pqEnd }));
                if (expPq.expiries?.length) {
                  availableExpiries = [...new Set(expPq.expiries.map(brokerCodeToIso).filter(Boolean))].sort();
                  const jPq = await brokerApi('replay?' + new URLSearchParams({ underlying: choice.symbol, exch: 'bse_fo', expiry: expPq.expiries[0], start: pqStart, end: pqEnd }));
                  if (mySwitch === switchSeq) { adopt(jPq.dataset); msg(''); return; }
                }
              }
            } catch {}
          }
          if (choice.exchange === 'nse_fo') {
            try {
              const win = resolveArchiveWindow(choice.symbol, cursorDay < defaultMinuteStartIST(todayIST()) ? cursorDay : '', '');
              try { await loadRecorded(choice.symbol, win.start, win.end, cursorDay < defaultMinuteStartIST(todayIST()) ? cursorDay : ''); }
              catch { const lw = resolveArchiveWindow(choice.symbol); await loadRecorded(choice.symbol, lw.start, lw.end); }
              msg('');
              return;
            } catch {}
          }
          render();
          msg(choice.symbol + ': ' + e.message, true, true);
        } finally {
          if (mySwitch === switchSeq) {
            loading = false;
            if (el('symbol-search')) el('symbol-search').disabled = false;
            if (el('symbol-select')) el('symbol-select').disabled = false;
          }
        }
      }

      // === Wire All Interactive Events ===
      el('btn-new').onclick = () => newSimulation();

      el('btn-simulations').onclick = guard(async () => {
        generation++;
        pause();
        await saveQueue.catch(() => {});
        let rows = db ? await db.list() : [];
        const renderSavedListHtml = list =>
          list.map((x, i) =>
            '<div class="opstra-saved-row" style="display:flex;gap:6px;align-items:center;">' +
            '<button type="button" class="opstra-saved-item" data-study="' + i + '" style="flex:1;text-align:left;">' + esc(x.name) + '</button>' +
            '<button type="button" class="opstra-btn-close-red" data-del-study="' + i + '" aria-label="Delete ' + esc(x.name) + '" title="Delete saved simulation" style="padding:6px 10px;min-width:auto;">×</button>' +
            '</div>'
          ).join('') || '<p class="opstra-empty">No saved simulations yet.</p>';
        const dom = dialog(
          'Saved Simulations',
          '<div class="opstra-saved-list" id="opstra-saved-list-body">' +
            renderSavedListHtml(rows) +
            '</div>' +
            '<div class="opstra-data-actions">' +
            '<button type="button" id="opstra-modal-custom-new">Custom Date Range…</button>' +
            '<button type="button" id="opstra-modal-export">Export Current JSON</button>' +
            '<label class="opstra-btn-outline opstra-file-lbl">Import JSON<input type="file" id="opstra-modal-restore" accept=".json" hidden></label>' +
            '</div>'
        );
        dom.onclick = guard(async e => {
          const delBtn = e.target.closest('[data-del-study]');
          if (delBtn && db?.remove) {
            const idx = +delBtn.dataset.delStudy;
            const target = rows[idx];
            const delId = target?.session?.id ?? target?.id;
            if (delId != null) {
              await db.remove(delId);
              rows = await db.list();
              const listBox = dom.querySelector('#opstra-saved-list-body');
              if (listBox) listBox.innerHTML = renderSavedListHtml(rows);
            }
            return;
          }
          const loadBtn = e.target.closest('[data-study]');
          if (loadBtn) { restore(rows[+loadBtn.dataset.study]); close(); }
        });
        const customNewBtn = dom.querySelector('#opstra-modal-custom-new');
        if (customNewBtn) customNewBtn.onclick = () => { close(); newSimulation(fnoExch() + '|' + (s?.symbol || 'NIFTY')); };
        const expBtn = dom.querySelector('#opstra-modal-export');
        if (expBtn) expBtn.onclick = () => { if (s) download('iwsm-simulation.json', JSON.stringify(serial())); };
        const resIn = dom.querySelector('#opstra-modal-restore');
        if (resIn) resIn.onchange = guard(async e => {
          const file = e.target.files[0];
          if (!file || !/\.json$/i.test(file.name) || file.size > 15 * 1024 * 1024) throw Error('Choose a JSON file below 15 MB.');
          manualLoadSeq++; generation++;
          restore(JSON.parse(await file.text()));
          close();
        });
      });

      el('btn-liquidity').onclick = () => {
        const dom = dialog(
          'Liquidity Guidelines',
          '<ul style="margin:0 0 12px;padding-left:18px;line-height:1.65;">' +
            '<li><strong>Nifty Monthly Options:</strong> Liquid up to 60 DTE (Days to Expiry) and well-suited for Calendar Spreads.</li>' +
            '<li><strong>Nifty Weekly Options:</strong> Weekly contracts began from Feb 14, 2019 expiry; generally liquid up to 14 DTE (early Feb 2019 weeklies had liquidity only within 4–5 DTE).</li>' +
            '<li><strong>Bank Nifty Monthly Options:</strong> Irregular liquidity beyond 30 DTE; avoid long-dated monthly calendar spreads.</li>' +
            '<li><strong>Bank Nifty Weekly Options:</strong> Liquid up to ~14 DTE; can be paired with near monthlies or weeklies for calendars.</li>' +
            '<li><strong>Stock Options:</strong> Moderately liquid compared to Index options; multi-expiry calendar spreads are generally illiquid in stock options.</li>' +
            '</ul>' +
            '<p style="font-size:0.82rem;color:var(--op-muted);margin:0 0 14px;"><strong>Paper Simulation Only:</strong> All executions occur strictly inside IWSM\'s isolated paper ledger on verified NSE/BSE quotes (zero-volume bars block fills; no live broker orders are ever placed).</p>' +
            '<div style="display:flex;justify-content:flex-end;"><button type="button" class="opstra-btn-navy" data-close-modal="1">CLOSE</button></div>'
        );
        dom.querySelector('[data-close-modal]')?.addEventListener('click', close);
      };

      // Searchable Combobox
      const symInput = el('symbol-search'), symCaret = el('symbol-caret'), symDrop = el('search-matches');
      symInput.addEventListener('focus', () => { closeCalendars(); comboOpen = true; comboFilter = ''; symInput.select(); renderComboDropdown(); });
      symInput.addEventListener('input', e => { comboOpen = true; comboFilter = e.target.value || ''; renderComboDropdown(); });
      symInput.addEventListener('keydown', guard(async e => {
        if (e.key === 'Escape') { closeCombo(true); symInput.blur(); }
        else if (e.key === 'Enter') {
          e.preventDefault();
          const q = (symInput.value || '').trim();
          if (!q) { closeCombo(true); return; }
          let matches = findMatchingInstruments(q);
          if (!matches.length) { await refreshInstruments().catch(() => {}); matches = findMatchingInstruments(q); }
          if (!matches.length) { msg('No F&O contract matches "' + q.toUpperCase() + '".', true, true); return; }
          const picked = matches[0].exchange + '|' + matches[0].symbol;
          closeCombo(false);
          symInput.value = matches[0].symbol;
          symInput.blur();
          await switchInstrument(picked);
        }
      }));
      symCaret.addEventListener('click', () => {
        closeCalendars();
        if (comboOpen) closeCombo(true);
        else { comboOpen = true; comboFilter = ''; symInput.focus(); renderComboDropdown(); }
      });
      symDrop.addEventListener('click', guard(async e => {
        const btn = e.target.closest('[data-pick-symbol]');
        if (!btn) return;
        const picked = btn.dataset.pickSymbol, ch = instrumentChoice(picked);
        closeCombo(false);
        symInput.value = ch.symbol;
        await switchInstrument(picked);
      }));
      el('symbol-select').onchange = guard(async () => { await switchInstrument(el('symbol-select').value); });

      // Opstra Calendar Date Inputs (click opens popover immediately; typing + Enter also works!)
      for (const which of ['start', 'payoff']) {
        const inp = el(which + '-date');
        const pop = el(which + '-cal');
        inp.addEventListener('click', e => {
          e.stopPropagation();
          closeCombo(true);
          openCalendar(which);
        });
        inp.addEventListener('keydown', guard(async e => {
          if (e.key === 'Escape') { closeCalendars(); render(); }
          else if (e.key === 'Enter') {
            e.preventDefault();
            const parsed = parseUserDate(inp.value);
            closeCalendars();
            if (parsed) {
              if (which === 'start') await selectStartDate(parsed);
              else selectPayoffDate(parsed);
            } else {
              render();
            }
          }
        }));
        pop.addEventListener('click', guard(async e => {
          e.stopPropagation();
          const navYear = e.target.closest('[data-cal-nav-year]');
          if (navYear && activeCalendar) {
            const deltaY = +navYear.dataset.calNavYear;
            const maxY = activeCalendar.which === 'payoff' ? Number(todayIST().slice(0, 4)) + 5 : Number(todayIST().slice(0, 4));
            activeCalendar.year = Math.max(2017, Math.min(maxY, activeCalendar.year + deltaY));
            renderCalendarPopover();
            return;
          }
          const qyBtn = e.target.closest('[data-cal-quick-year]');
          if (qyBtn && activeCalendar) {
            activeCalendar.year = +qyBtn.dataset.calQuickYear;
            if (activeCalendar.mode === 'years') activeCalendar.mode = 'days';
            renderCalendarPopover();
            return;
          }
          const nav = e.target.closest('[data-cal-nav]');
          if (nav && activeCalendar) {
            const delta = +nav.dataset.calNav;
            const tod = todayIST();
            const curYear = Number(tod.slice(0, 4)), curMonthIdx = Number(tod.slice(5, 7)) - 1;
            const maxY = activeCalendar.which === 'payoff' ? curYear + 5 : curYear;
            if (activeCalendar.mode === 'days') {
              activeCalendar.month += delta;
              if (activeCalendar.month < 0) { activeCalendar.month = 11; activeCalendar.year--; }
              if (activeCalendar.month > 11) { activeCalendar.month = 0; activeCalendar.year++; }
              if (activeCalendar.year < 2017) { activeCalendar.year = 2017; activeCalendar.month = 0; }
              if (activeCalendar.year > maxY) { activeCalendar.year = maxY; activeCalendar.month = activeCalendar.which === 'start' ? curMonthIdx : 11; }
              if (activeCalendar.which === 'start' && activeCalendar.year === curYear && activeCalendar.month > curMonthIdx) {
                activeCalendar.month = curMonthIdx;
              }
            } else if (activeCalendar.mode === 'months' || activeCalendar.mode === 'years') {
              activeCalendar.year = Math.max(2017, Math.min(maxY, activeCalendar.year + delta));
            }
            renderCalendarPopover();
            return;
          }
          if (e.target.closest('[data-cal-mode-toggle]') && activeCalendar) {
            activeCalendar.mode = activeCalendar.mode === 'days' ? 'months' : activeCalendar.mode === 'months' ? 'years' : 'days';
            renderCalendarPopover();
            return;
          }
          const mBtn = e.target.closest('[data-cal-month]');
          if (mBtn && activeCalendar) {
            activeCalendar.month = +mBtn.dataset.calMonth;
            activeCalendar.mode = 'days';
            renderCalendarPopover();
            return;
          }
          const yBtn = e.target.closest('[data-cal-year]');
          if (yBtn && activeCalendar) {
            activeCalendar.year = +yBtn.dataset.calYear;
            activeCalendar.mode = 'months';
            renderCalendarPopover();
            return;
          }
          const dBtn = e.target.closest('[data-cal-iso]');
          if (dBtn && !dBtn.disabled) {
            const iso = dBtn.dataset.calIso;
            closeCalendars();
            if (which === 'start') await selectStartDate(iso);
            else selectPayoffDate(iso);
          }
        }));
      }

      document.addEventListener('click', e => {
        if (comboOpen && !el('combobox')?.contains(e.target)) closeCombo(true);
        if (activeCalendar && !el('start-date-wrap')?.contains(e.target) && !el('payoff-date-wrap')?.contains(e.target)) closeCalendars();
      });

      // Expiry & Record (Opstra Parity: requires active position -> prompts Simulation Name)
      el('expiry-select').onchange = guard(async () => { pause(); await switchExpiry(el('expiry-select').value); });
      el('btn-record').onclick = guard(async () => {
        if (!s || !d) return;
        const posCount = P.valuation(d, s).positions.length;
        if (recording) {
          recording = false;
          await persist(recordedSimName);
          el('btn-record').classList.remove('recording');
          el('btn-record').innerHTML = '<span class="opstra-dot-red">●</span> RECORD SIMULATION';
          el('btn-record').setAttribute('aria-pressed', 'false');
          msg('Saved recorded simulation "' + (recordedSimName || s.symbol) + '".');
          recordedSimName = '';
          return;
        }
        if (posCount === 0) {
          msg('Add at least one position before recording a simulation.');
          return;
        }
        const defaultName = s.symbol + ' ' + formatOpstraClock(s.cursor);
        const dom = dialog(
          'Record Simulation',
          '<form class="opstra-edit-form">' +
            '<label class="opstra-underline-field"><input name="simName" type="text" maxlength="80" value="' + esc(defaultName) + '" required autofocus><span>Simulation Name *</span></label>' +
            '<div class="opstra-edit-foot" style="justify-content:flex-end;gap:10px;">' +
            '<button type="button" class="opstra-btn-close-red" data-close-modal="1">CANCEL</button>' +
            '<button type="submit">OK</button>' +
            '</div>' +
            '</form>'
        );
        const f = dom.querySelector('form');
        f.querySelector('[data-close-modal]')?.addEventListener('click', close);
        f.onsubmit = guard(async e => {
          e.preventDefault();
          const chosenName = String(f.elements.simName.value || '').trim() || defaultName;
          recordedSimName = chosenName;
          recording = true;
          el('btn-record').classList.add('recording');
          el('btn-record').innerHTML = '<span class="opstra-dot-red">■</span> STOP RECORDING';
          el('btn-record').setAttribute('aria-pressed', 'true');
          close();
          msg('Recording simulation "' + recordedSimName + '" — view anytime under SIMULATIONS.');
          await persist(recordedSimName);
        });
      });

      // 13 Playback Controls
      host.querySelectorAll('[data-mins]').forEach(b => {
        b.onclick = guard(async () => { pause(); await frameStep(+b.dataset.mins); });
      });

      el('btn-play').onclick = guard(async () => {
        if (timer) { pause(); return; }
        const frames = P.frames(d, s);
        if (frames.length < 2 || (activeTimeframe < 1440 && !hasGenuineSubdayBars(d, s))) {
          await setTimeframe(activeTimeframe < 1440 ? activeTimeframe : 5);
          if (P.frames(d, s).length < 2) return;
        }
        const curFrames = P.frames(d, s);
        if (s.cursor === curFrames.at(-1)) change(P.advance(d, s, curFrames[0]));
        el('btn-play').textContent = 'Ⅱ PAUSE';
        el('btn-play').setAttribute('aria-pressed', 'true');
        timer = setInterval(guard(() => frameStep(+el('timeframe').value)), +el('speed').value);
      });

      el('timeframe').onchange = guard(() => setTimeframe(+el('timeframe').value));
      el('speed').onchange = () => { const was = timer; pause(); if (was) el('btn-play').click(); };

      // IV Chart, Inline Strategies Panel & Get Option Chain
      el('btn-iv-chart').onclick = () => renderIvAnalyticsModal();

      el('btn-strategies').onclick = () => {
        stratPanelOpen = !stratPanelOpen;
        renderStrategiesPanel();
      };
      el('strat-cats').onclick = e => {
        const btn = e.target.closest('[data-outlook]');
        if (!btn) return;
        stratOutlook = btn.dataset.outlook;
        renderStrategiesPanel();
      };
      el('strat-cards').onclick = guard(e => {
        const card = e.target.closest('[data-tpl-idx]');
        if (!card) return;
        const tplIdx = +card.dataset.tplIdx;
        editAtCursor();
        const nextS = root.IWSMPaperTemplates.apply(d, s, { index: tplIdx, lots: Math.max(1, +el('chain-lots').value || 1), expiry: viewExpiry });
        if (viewExpiry) payoffDate = viewExpiry;
        change(nextS);
        stratPanelOpen = false;
        renderStrategiesPanel();
      });

      el('btn-get-chain').onclick = () => {
        const x = el('chain-section');
        x.hidden = !x.hidden;
        el('btn-get-chain').setAttribute('aria-expanded', String(!x.hidden));
        if (!x.hidden) x.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };

      // Middle Section Controls
      el('btn-reset').onclick = guard(() => {
        pause();
        persist();
        const prevCursor = s.cursor;
        let fresh = P.create(d, { symbol: s.symbol, start: s.start, end: s.end, ...s.settings });
        if (prevCursor && P.frames(d, fresh).includes(prevCursor) && fresh.cursor !== prevCursor) fresh = P.advance(d, fresh, prevCursor);
        change(fresh);
      });

      el('positions-list').onclick = guard(e => {
        const node = e.target.closest('[data-position]');
        if (!node) return;
        const p = P.valuation(d, s).positions[+node.dataset.position];
        if (!p) return;
        const act = node.dataset.act;
        if (act === 'toggle') { if (p.closed) return; editAtCursor(); change(P.toggle(d, s, p.id, p.enabled === false)); }
        else if (act === 'edit') { if (p.closed) return; editLegDialog(p); }
        else if (act === 'reverse') { if (p.closed) return; editAtCursor(); change(P.modify(d, s, p.id, { side: -p.side })); }
        else if (act === 'remove') { editAtCursor(); change(P.remove(d, s, p.id)); }
        else if (act === 'risk') {
          if (p.closed) return;
          if (p.expiry < s.cursor.slice(0, 10)) {
            const at = P.frames(d, s).filter(t => t.slice(0, 10) <= p.expiry && d.records.has([s.symbol, t, p.expiry, p.type, p.type === 'FUT' ? 0 : p.strike].join('|'))).at(-1);
            if (!at) throw Error('Return to an observed quote before expiry to exit.');
            change(P.advance(d, s, at));
          } else riskDialog(p);
        }
      });

      host.querySelectorAll('.opstra-tab-btn').forEach(b => {
        b.onclick = () => {
          activeTab = b.dataset.tab;
          const spot = d.spots.get(s.symbol + '|' + s.cursor);
          const atm = computeAtmSummary(spot, currentFuture());
          renderChart(analysis(atm.atmIvPct), P.valuation(d, s));
        };
      });

      el('basis-toggle').onchange = () => { basis = el('basis-toggle').checked ? 'future' : 'spot'; render(); };
      el('btn-refresh').onclick = guard(() => refreshPayoffAndQuotes());

      // Option Chain & Pagination (Futures BUY/SELL adds immediately with stepper lots, exact Opstra parity!)
      el('chain-body').onclick = guard(e => {
        const b = e.target.closest('[data-quote]');
        if (!b || b.disabled) return;
        ticket(chainRows[+b.dataset.quote], 1);
      });
      for (const [id, side] of [['btn-fut-buy', 1], ['btn-fut-sell', -1]]) {
        el(id).onclick = guard(() => {
          const fut = currentFuture();
          if (!fut) throw Error('Futures contract unavailable at this timestamp.');
          const lots = Math.max(1, Math.min(1000, +el('chain-lots').value || 1));
          addLegOrder(fut, side, lots);
          msg(`Added ${side === 1 ? 'Buy' : 'Sell'} ${lots}x ${isoToOpstraExpiry(fut.expiry)} FUTURES @ ₹${trimZero(fut.close, 2)}`);
        });
      }
      for (const [id, dir] of [['lot-minus', -1], ['lot-plus', 1]]) el(id).onclick = () => { el('chain-lots').value = Math.max(1, Math.min(1000, (+el('chain-lots').value || 1) + dir)); };
      el('chain-page-size').onchange = e => { chainPageSize = e.target.value; chainPage = 1; render(); };
      el('chain-prev').onclick = () => { if (chainPage > 1) { chainPage--; render(); } };
      el('chain-next').onclick = () => { chainPage++; render(); };

      // Left-Edge Quick-Add Drawer
      function setDrawerOpen(next) {
        drawerOpen = Boolean(next);
        el('quick-drawer').hidden = !drawerOpen;
        el('quick-drawer-backdrop').hidden = !drawerOpen;
        el('quick-drawer-tab').setAttribute('aria-expanded', String(drawerOpen));
        if (drawerOpen) render();
      }
      el('quick-drawer-tab').onclick = () => setDrawerOpen(!drawerOpen);
      el('drawer-close').onclick = () => setDrawerOpen(false);
      el('quick-drawer-backdrop').onclick = () => setDrawerOpen(false);
      el('drawer-body').onclick = e => {
        const btn = e.target.closest('[data-dkey]');
        if (!btn || btn.disabled) return;
        const key = btn.dataset.dkey, side = +btn.dataset.dside, q = chainRows[+btn.dataset.dquote];
        if (!key || !q) return;
        if (pendingDrawerLegs.get(key)?.side === side) pendingDrawerLegs.delete(key);
        else pendingDrawerLegs.set(key, { quote: q, side });
        render();
      };
      el('drawer-add').onclick = guard(() => {
        if (!pendingDrawerLegs.size) return;
        const lots = Math.max(1, +el('chain-lots').value || 1);
        editAtCursor();
        let next = s;
        for (const { quote, side } of pendingDrawerLegs.values()) {
          next = P.order(d, next, { type: quote.type, expiry: quote.expiry, strike: quote.strike, side, lots, orderType: 'market' });
        }
        pendingDrawerLegs.clear();
        change(next);
        setDrawerOpen(false);
      });

      document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && activeCalendar) { closeCalendars(); render(); }
      });
      root.addEventListener('hashchange', pause);

      // Startup Hydration
      host.querySelectorAll('[data-mins]').forEach(b => { b.disabled = true; });
      let restoredFromStorage = false;

      root.IWSMSimulatorStartup.initialize({
        seed() {
          const raw = root.IWSMHistoryLab?.dataset() || root.IWSMNSEHistory;
          if (raw?.metadata?.synthetic || raw?.metadata?.modelled) throw Error('Load recorded data.');
          adopt(raw);
        },
        open: async () => { db = await Store.open(); },
        latest: () => db.latest(),
        restore(savedStudy) { restoredFromStorage = true; restore(savedStudy); },
        save: persist,
        revision: () => generation,
        onError: e => msg(e.message),
      })
        .then(async () => {
          if (!s) return;
          if (restoredFromStorage && hasGenuineSubdayBars(d, s)) return;
          const startManual = manualLoadSeq;
          if (tfSwitchSeq > 0 || switchSeq > 0 || expirySwitchSeq > 0) return;
          const targetSym = s.symbol || 'NIFTY', targetExch = fnoExch();
          try {
            const keepTf = preferredIntradayTf || 5;
            const res = await fetchBestIntradayReplay({ sym: targetSym, exch: targetExch, anchorDay: todayIST(), preferExpiryIso: '', hasOpenLegs: false });
            if (!res?.dataset) return;
            if (manualLoadSeq !== startManual || tfSwitchSeq > 0 || switchSeq > 0 || expirySwitchSeq > 0 || hasGenuineSubdayBars(d, s)) return;
            availableExpiries = [...new Set((res.expRes?.expiries || []).map(brokerCodeToIso).filter(Boolean))].sort();
            activeTimeframe = keepTf;
            adopt(res.dataset);
            activeTimeframe = keepTf;
            render();
            msg('');
          } catch {}
        })
        .catch(e => msg(e.message));

      apiFetch('/api/nse-library?mode=catalog')
        .then(jsonResponse)
        .then(j => {
          symbols = (j.symbols || []).map(x => (typeof x === 'string' ? x : x.symbol));
          archiveDates = j.dates || [];
          symbolDates = j.symbolDates || {};
          if (s) render();
        })
        .catch(() => {});

      refreshInstruments().then(() => { if (s) render(); }).catch(() => {});
      refreshBrokerAuthStatus();

      if (root.IWSMLiveSync?.register) {
        root.IWSMLiveSync.register('simulator', () => refreshPayoffAndQuotes(true), {
          isVisible: () => !host.hidden && Boolean(s) && !timer,
        });
      }
      root.addEventListener('iwsm:live-api-changed', e => {
        apiBase = e?.detail?.apiBase || '';
        refreshInstruments().catch(() => {});
        if (!host.hidden && s) refreshPayoffAndQuotes(true).catch(() => {});
      });
      try {
        const pendingSimSym = root.sessionStorage.getItem('iwsm_pending_sim_symbol');
        if (pendingSimSym) {
          root.sessionStorage.removeItem('iwsm_pending_sim_symbol');
          setTimeout(() => {
            const simSearch = document.getElementById('opstra-symbol-search');
            if (simSearch) {
              simSearch.value = pendingSimSym;
              simSearch.dispatchEvent(new Event('input', { bubbles: true }));
              simSearch.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
            }
          }, 450);
        }
      } catch {}

      return { pause, refreshPayoffAndQuotes };
    },
  };
})(window);
