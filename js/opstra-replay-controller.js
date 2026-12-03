/* IWSM Options Simulator Controller — Exact Opstra workflow & layout, multi-timeframe (1m/5m/15m/30m/1D) playback, BSM/Black-76 Greeks & Paper Execution. */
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
      const money = x => {
        if (x === Infinity || x === -Infinity) return '₹ Undefined';
        return Number.isFinite(x) ? '₹ ' + trimZero(x, 2) : '—';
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
      let viewExpiry = '', payoffDate = '', activeTab = 'payoff', basis = 'spot', recording = false, modal = null;
      let chainRows = [], symbols = ['NIFTY'], archiveDates = [], symbolDates = {}, loading = false;
      let availableExpiries = [], expirySyncKey = '', expirySwitchSeq = 0, tfSwitchSeq = 0, manualLoadSeq = 0, switchSeq = 0;
      let brokerExpiryDetails = {}, brokerAuth = { connected: false };
      let apiBase = '', apiProbePromise = null;
      let activeTimeframe = 5, preferredIntradayTf = 5;
      let greeksInDecimals = false, greeksInRs = false;
      let chainPageSize = 'all', chainPage = 1;
      let comboOpen = false, comboFilter = '';
      let drawerOpen = false;
      const pendingDrawerLegs = new Map(); // key -> { quote, side }

      const settings = { initialBalance: 1000000, feePerOrder: 20, feeBps: 0, slippage: 0, marginRate: 0.2, rate: 6.5, dividend: 0 };

      const status = el('status');

      function todayIST() {
        return new Date(Date.now() + 19800000).toISOString().slice(0, 10);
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
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return days[dObj.getUTCDay()] + ' ' + m[3] + '-' + months[+m[2] - 1] + '-' + m[1] + ' ' + m[4];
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

      function msg(text, persistVisible = false) {
        if (!status) return;
        clearTimeout(toastTimer);
        if (!text) {
          status.textContent = '';
          status.hidden = true;
          return;
        }
        status.textContent = text;
        status.hidden = false;
        if (!persistVisible) {
          toastTimer = setTimeout(() => {
            if (status && status.textContent === text) status.hidden = true;
          }, 4200);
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
            msg(e.message || String(e), true);
          }
        };
      }

      function serial() {
        return { format: 'iwsm-paper-v1', name: s.symbol + ' · ' + formatOpstraClock(s.cursor), dataset: M.exportDataset(d), bundle, session: s, savedAt: Date.now() };
      }

      function persist() {
        if (!s || !db) return Promise.resolve();
        const raw = serial();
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
          '<header><h2>' + esc(title) + '</h2><button type="button" aria-label="Close ' + esc(title) + '">×</button></header>' +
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
        for (const c of prevD.contracts) {
          if (c.symbol !== prevS.symbol) continue;
          const hk = [c.expiry, c.type, c.type === 'FUT' ? 0 : c.strike].join('|');
          if (!heldKeys.has(hk)) continue;
          const ts = c.timestamp || c.date;
          if (!inDates.has(String(ts).slice(0, 10)) && !eventTimes.has(ts)) continue;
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
          if ((inDates.has(String(ts).slice(0, 10)) || eventTimes.has(ts)) && !uMap.has(ts)) uMap.set(ts, u);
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

      function adopt(raw, b = null, session = null, preservePositions = false, advanceToLatest = false) {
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
          chainPage = 1;
        }
        if (d.kind === 'daily' || d.metadata?.resolution === 'daily close') {
          activeTimeframe = 1440;
        } else if (activeTimeframe === 1440 && hasGenuineSubdayBars(d, s)) {
          activeTimeframe = preferredIntradayTf || 5;
        }
        if (!preservePositions || (payoffDate && payoffDate < s.cursor.slice(0, 10))) {
          payoffDate = '';
        }
        if (!preservePositions) {
          viewExpiry = '';
          basis = 'spot';
          if (el('basis-toggle')) el('basis-toggle').checked = false;
        }
        if (!session && d.kind !== 'daily') {
          const allFrames = P.frames(d, s);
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
        const exch = fnoExch();
        const sym = s.symbol;
        const anchorDay = s.cursor.slice(0, 10);

        // 1. For NSE F&O (all 224 stocks & indices), load fast multi-day verified NSE daily archive first (<600ms)
        if (exch === 'nse_fo') {
          try {
            const win = resolveArchiveWindow(sym);
            const q = new URLSearchParams({ mode: 'load', symbol: sym, start: win.start, end: win.end });
            const j = await jsonResponse(await apiFetch('/api/nse-library?' + q));
            const rawDs = j.dataset || j.data || j;
            const days = new Set((rawDs?.contracts || []).map(c => String(c.timestamp || c.date || '').slice(0, 10)));
            if (days.size >= 2) {
              adopt(rawDs);
              activeTimeframe = 1440;
              const fr = P.frames(d, s);
              if (dir < 0 && fr.length > 1) {
                s = P.advance(d, s, fr.at(-1));
              }
              render();
              return true;
            }
          } catch {}
        }

        // 2. For BSE F&O (e.g. SENSEX) or fallback, load multi-day Parquet archive
        try {
          const st = await brokerApi('market-status?' + new URLSearchParams({ underlying: sym, exch }));
          const pqSym = st.parquetCoverage?.symbols?.[0];
          if (pqSym?.latestDate && pqSym?.earliestDate) {
            const pqEnd = anchorDay <= pqSym.latestDate && anchorDay >= pqSym.earliestDate ? anchorDay : pqSym.latestDate;
            const pqStart = addCalendarDays(pqEnd, -4);
            const expRes = await brokerApi('expiries?' + new URLSearchParams({ underlying: sym, exch, start: pqStart, end: pqEnd }));
            const chosenExp = pickPreferredBrokerExpiry(expRes, viewExpiry, pqEnd);
            if (chosenExp) {
              const j = await brokerApi('replay?' + new URLSearchParams({ underlying: sym, exch, expiry: chosenExp, start: pqStart, end: pqEnd }));
              const days = new Set((j.dataset?.contracts || []).map(c => String(c.timestamp || c.date || '').slice(0, 10)));
              if (days.size >= 2) {
                adopt(j.dataset);
                activeTimeframe = 1440;
                if (dir < 0) {
                  const fr = P.frames(d, s);
                  if (fr.length > 1) s = P.advance(d, s, fr.at(-1));
                }
                render();
                return true;
              }
            }
          }
        } catch {}
        return false;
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
          pause();
          msg('Reached the ' + (dir < 0 ? 'start' : 'end') + ' of loaded simulation window.');
          return;
        }
        change(P.advance(d, s, target));
        if (s.cursor === frames.at(-1)) pause();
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
        if (/failed to fetch|networkerror|load failed|fetch/i.test(raw)) {
          return 'Market data server could not be reached.';
        }
        return raw || 'Market data request failed.';
      }

      async function probeLocalBackend() {
        if (apiBase) return apiBase;
        if (apiProbePromise) return apiProbePromise;
        const h = root.location?.hostname || '';
        const isLocalHost = /^(127\.0\.0\.1|localhost)$/i.test(h);
        if (root.location?.protocol === 'https:' || /\.github\.io$/i.test(h) || (!isLocalHost && root.location?.protocol !== 'file:')) {
          return '';
        }
        const isFile = root.location?.protocol === 'file:';
        const candidates = ['http://127.0.0.1:4174', 'http://localhost:4174'].filter(c => root.location?.origin !== c);
        if (!candidates.length) return '';
        apiProbePromise = Promise.any(
          candidates.map(async candidate => {
            const r = await fetch(candidate + '/api/aliceblue/health', {
              credentials: isFile ? 'omit' : 'include',
              signal: AbortSignal.timeout(750),
            });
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

      let staticInstCache = null;
      let staticExpCache = null;
      let universalFnoPromise = null;
      const staticReplayCache = new Map();

      async function loadUniversalFnoBundle() {
        if (root.IWSMFnoArchiveBundle) return root.IWSMFnoArchiveBundle;
        if (universalFnoPromise) return universalFnoPromise;
        universalFnoPromise = (async () => {
          if (root.location?.protocol !== 'file:') {
            try {
              const r = await fetch('assets/market-cache/fno-all-archive.json');
              if (r.ok) {
                root.IWSMFnoArchiveBundle = await r.json();
                return root.IWSMFnoArchiveBundle;
              }
            } catch {}
          }
          if (typeof document !== 'undefined') {
            await new Promise(resolve => {
              const sc = document.createElement('script');
              sc.src = 'js/fno-archive-bundle.js';
              sc.onload = resolve;
              sc.onerror = resolve;
              document.head.appendChild(sc);
            });
          }
          return root.IWSMFnoArchiveBundle || null;
        })().finally(() => { universalFnoPromise = null; });
        return universalFnoPromise;
      }

      function unpackUniversalFnoDataset(bundleObj, sym, requestedExp = '', startIso = '', endIso = '') {
        const entry = bundleObj?.symbols?.[sym];
        const dates = bundleObj?.dates || [];
        if (!entry || !dates.length) return null;
        const targetIso = brokerCodeToIso(requestedExp) || '';
        const typeNames = ['CE', 'PE', 'FUT'];
        const contracts = [];
        for (const [dIdx, eIdx, tCode, strike, close, oi, vol] of entry.c || []) {
          const dt = dates[dIdx];
          const expIso = entry.e[eIdx];
          const typ = typeNames[tCode] || 'CE';
          if (!dt || !expIso) continue;
          if (targetIso && typ !== 'FUT' && expIso !== targetIso && entry.e.includes(targetIso)) continue;
          contracts.push({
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
        if (!contracts.some(c => c.type !== 'FUT')) return null;
        const underlying = (entry.u || []).map(([dIdx, close]) => ({
          timestamp: dates[dIdx] + 'T15:30',
          symbol: sym,
          close,
        })).filter(u => u.timestamp && u.close > 0);
        return {
          dataset: {
            source: 'Verified NSE Multi-Session F&O Archive (' + sym + ')',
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
          notice: 'Loaded verified multi-session option chain for ' + sym + ' (' + dates[0] + ' to ' + dates.at(-1) + ').',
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
        return {
          status: isOpen ? 'open' : 'closed',
          isOpen,
          dateIST,
          timeIST,
          reason: isOpen ? 'Regular F&O Session (09:15–15:30 IST)' : isWeekend ? 'Weekend' : 'Post-Market',
        };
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
        if (p === '/api/aliceblue/market-status') return jsonSynthResponse({ marketStatus: mkt, snapshotCoverage: { hasSnapshots: false } });
        if (p === '/api/aliceblue/instruments') {
          if (!staticInstCache) {
            const r = await fetch('assets/market-cache/instruments.json');
            if (!r.ok) return jsonSynthResponse({ detail: 'Static instrument catalog unavailable' }, 404);
            staticInstCache = await r.json();
          }
          return jsonSynthResponse(staticInstCache);
        }
        if (p === '/api/aliceblue/expiries') {
          const sym = (q.get('underlying') || 'NIFTY').toUpperCase();
          const exch = (q.get('exch') || 'nse_fo').toLowerCase();
          const start = q.get('start') || '';
          if (exch === 'bse_fo' && sym === 'SENSEX' && root.location?.protocol !== 'file:') {
            try {
              const r = await fetch('assets/market-cache/replay-SENSEX.json');
              if (r.ok) {
                const sd = await r.json();
                const isos = [...new Set((sd.dataset?.contracts || []).filter(c => c.type !== 'FUT').map(c => c.expiry))].sort();
                if (isos.length) {
                  const codes = isos.map(isoToBrokerCode);
                  return jsonSynthResponse({
                    expiries: codes,
                    minuteExpiries: codes,
                    parquetMinuteAvailable: true,
                    expiryDetails: isos.map((iso, i) => ({ expiry: codes[i], iso, cycle: 'weekly', dte: 0 })),
                    marketStatus: mkt,
                  });
                }
              }
            } catch {}
          }
          if (!staticExpCache) {
            const r = await fetch('assets/market-cache/expiries.json');
            staticExpCache = r.ok ? await r.json() : {};
          }
          const hit = staticExpCache[exch + '|' + sym];
          if (hit && hit.expiries?.length) {
            const details = Array.isArray(hit.expiryDetails) ? hit.expiryDetails : [];
            const liveDetails = !start && details.length
              ? details.filter(item => !item.iso || item.iso >= mkt.dateIST)
              : details;
            const useDetails = liveDetails.length ? liveDetails : details;
            const useExps = useDetails.length ? useDetails.map(item => item.expiry) : hit.expiries;
            return jsonSynthResponse({ ...hit, expiries: useExps, expiryDetails: useDetails, marketStatus: mkt });
          }
          const fnoBundle = await loadUniversalFnoBundle();
          const bSym = fnoBundle?.symbols?.[sym];
          if (bSym?.e?.length) {
            const expCodes = bSym.e.map(isoToBrokerCode);
            const details = bSym.e.map((iso, idx) => ({
              expiry: expCodes[idx],
              iso,
              cycle: 'monthly',
              dte: Math.max(0, Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(mkt.dateIST + 'T00:00:00Z')) / 86400000)),
            }));
            return jsonSynthResponse({ expiries: expCodes, expiryDetails: details, marketStatus: mkt, source: 'Verified NSE F&O Archive' });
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
          const cacheKey = (isSnap ? 'snap:' : 'replay:') + sym + ':' + (reqExpIso || '') + ':' + reqStart;
          if (!staticReplayCache.has(cacheKey) && root.location?.protocol !== 'file:') {
            const urls = [];
            if (isSnap) {
              if (STATIC_SNAP_SYMS.has(sym)) urls.push('assets/market-cache/snapshot-' + encodeURIComponent(sym) + '.json');
              if (STATIC_REPLAY_SYMS.has(sym)) urls.push('assets/market-cache/replay-' + encodeURIComponent(sym) + '.json');
            } else {
              if (sym === 'NIFTY' && (reqExp === '17NOV26' || reqExpIso === '2026-11-17')) {
                urls.push('assets/market-cache/replay-NIFTY-17NOV26.json');
              }
              if (STATIC_REPLAY_SYMS.has(sym)) urls.push('assets/market-cache/replay-' + encodeURIComponent(sym) + '.json');
            }
            for (const u of urls) {
              try {
                const r = await fetch(u);
                if (!r.ok) continue;
                const candidate = await r.json();
                const cRows = candidate?.dataset?.contracts || [];
                const uniqueTs = new Set(cRows.map(c => c.timestamp || c.date).filter(Boolean));
                if (!isSnap && (candidate?.dataset?.metadata?.singleSnapshot || uniqueTs.size < 2)) continue;
                // Ensure static replay file actually contains requested expiry (fixes INFY 25JAN27 empty chain!)
                if (reqExpIso && !cRows.some(c => c.type !== 'FUT' && c.expiry === reqExpIso)) continue;
                // Ensure static replay isn't ignoring a historical date request covered by fno-all-archive
                const cDates = [...new Set(cRows.map(c => String(c.timestamp || c.date || '').slice(0, 10)).filter(Boolean))].sort();
                if (reqEnd && cDates.length && reqEnd < cDates[0]) continue;
                staticReplayCache.set(cacheKey, candidate);
                break;
              } catch {}
            }
          }
          if (staticReplayCache.has(cacheKey)) return jsonSynthResponse(staticReplayCache.get(cacheKey));
          const fnoBundle = await loadUniversalFnoBundle();
          const unpacked = unpackUniversalFnoDataset(fnoBundle, sym, reqExp, reqStart, reqEnd);
          if (unpacked) return jsonSynthResponse(unpacked);
          return jsonSynthResponse({ detail: 'Option-chain dataset for ' + sym + ' is not available in the static cache.' }, 404);
        }
        if (p === '/api/nse-library') {
          const mode = q.get('mode') || 'catalog';
          const reqSym = (q.get('symbol') || 'NIFTY').toUpperCase();
          const fnoBundle = await loadUniversalFnoBundle();
          if (mode === 'catalog') {
            if (fnoBundle?.symbols) {
              const syms = Object.keys(fnoBundle.symbols).sort();
              const sd = {};
              for (const k of syms) sd[k] = fnoBundle.dates;
              return jsonSynthResponse({ success: true, symbols: syms, dates: fnoBundle.dates, symbolDates: sd });
            }
            const hist = root.IWSMNSEHistory;
            const allDates = [...new Set((hist?.underlying || []).map(u => String(u.timestamp || u.date || '').slice(0, 10)).filter(Boolean))].sort();
            return jsonSynthResponse({ success: true, symbols: ['NIFTY'], dates: allDates, symbolDates: { NIFTY: allDates } });
          }
          if (mode === 'load' || mode === 'window') {
            const unpacked = unpackUniversalFnoDataset(fnoBundle, reqSym, '', q.get('start') || '', q.get('end') || '');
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
        if ((isFile || isGithubPages) && !apiBase) await probeLocalBackend();
        if (isGithubPages && !apiBase) return await staticGithubPagesFetch(urlPath);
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
        if (!avail.length) {
          if (preferredStart && preferredEnd && preferredStart <= preferredEnd && (Date.parse(preferredEnd) - Date.parse(preferredStart)) / 86400000 <= 30) {
            return { start: preferredStart, end: preferredEnd };
          }
          return { start: '2026-10-28', end: '2026-11-04' };
        }
        if (preferredStart && preferredEnd && preferredStart <= preferredEnd) {
          const inWindow = avail.filter(dt => dt >= preferredStart && dt <= preferredEnd);
          if (inWindow.length && (Date.parse(preferredEnd) - Date.parse(preferredStart)) / 86400000 <= 30) {
            return { start: preferredStart, end: preferredEnd };
          }
          if (preferredStart <= avail.at(-1)) {
            const idx = avail.findIndex(dt => dt >= preferredStart);
            if (idx >= 0) {
              const slice = avail.slice(Math.max(0, idx - 1), Math.min(avail.length, idx + 5));
              return { start: slice[0], end: slice.at(-1) };
            }
          }
        }
        const recent = avail.slice(-5);
        return { start: recent[0], end: recent.at(-1) };
      }

      async function loadRecorded(symbol, start, end) {
        pause();
        const request = ++generation;
        msg('Loading ' + symbol.toUpperCase() + ' option chain…', true);
        const q = new URLSearchParams({ mode: 'load', symbol: symbol.toUpperCase(), start, end });
        const j = await jsonResponse(await apiFetch('/api/nse-library?' + q));
        if (request !== generation) return;
        adopt(j.dataset || j.data || j);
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
          return {
            iv: q.iv / 100,
            g: { delta: q.delta, gamma: q.gamma ?? 0, theta: q.theta ?? 0, vega: q.vega ?? 0, rho: q.rho ?? 0 },
          };
        }
        if (!Number.isFinite(refPrice) || refPrice <= 0 || !(q.close > 0)) return { iv: null, g: null };
        const days = Math.max(0, (Date.parse(q.expiry + 'T15:30:00+05:30') - M.instant(s.cursor)) / 86400000);
        const rate = (d.metadata.rate ?? s.settings.rate) / 100;
        const div = useFuturesCarry ? rate : (d.metadata.dividend ?? s.settings.dividend) / 100;
        let iv = d.metadata.modelled ? d.metadata.iv / 100 : Q.impliedVolatility(q.type, refPrice, q.strike, days, q.close, rate, div);
        if (iv === null && Number.isFinite(q.exchangeIv) && q.exchangeIv > 0) {
          iv = q.exchangeIv / 100;
        }
        if (iv !== null) {
          return { iv, g: E.greeks(q.type, refPrice, q.strike, days, iv, rate, div, Boolean(useFuturesCarry)) };
        }
        // Deep ITM / deep OTM option trading at intrinsic (zero time value): exact analytical boundary Delta!
        const boundaryDelta =
          q.type === 'CE'
            ? (refPrice > q.strike ? 1 : refPrice < q.strike ? 0 : 0.5)
            : (refPrice < q.strike ? -1 : refPrice > q.strike ? 0 : -0.5);
        return {
          iv: null,
          g: { delta: boundaryDelta, gamma: 0, theta: 0, vega: 0, rho: 0 },
        };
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
        if (first && (!payoffDate || payoffDate < s.cursor.slice(0, 10) || payoffDate > first)) payoffDate = first;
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

      // Opstra exact Greeks scaling helpers:
      // Default: Delta = side*lots*rawDelta*100, Gamma = side*lots*rawGamma*100, Theta = side*units*rawTheta, Vega = side*units*rawVega
      // Greeks in Decimals: Delta = side*lots*rawDelta, Gamma = side*lots*rawGamma, Theta = side*lots*rawTheta, Vega = side*lots*rawVega
      // Greeks in Rs: Delta = side*units*rawDelta, Gamma = side*units*rawGamma, Theta = side*units*rawTheta, Vega = side*units*rawVega
      function scaleRowGreeks(r, posObj) {
        if (!r?.greeks) return null;
        const lots = posObj ? posObj.remainingLots : Math.max(1, Math.round(r.units / (chainRows[0]?.lotSize || 1)));
        const units = r.units;
        const side = r.side;
        if (greeksInRs) {
          return {
            delta: r.greeks.delta * units * side,
            theta: r.greeks.theta * units * side,
            gamma: r.greeks.gamma * units * side,
            vega: r.greeks.vega * units * side,
          };
        }
        if (greeksInDecimals) {
          return {
            delta: r.greeks.delta * lots * side,
            theta: r.greeks.theta * lots * side,
            gamma: r.greeks.gamma * lots * side,
            vega: r.greeks.vega * lots * side,
          };
        }
        return {
          delta: r.greeks.delta * lots * side * 100,
          theta: r.greeks.theta * units * side,
          gamma: r.greeks.gamma * lots * side * 100,
          vega: r.greeks.vega * units * side,
        };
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
          sum.delta += g.delta;
          sum.theta += g.theta;
          sum.gamma += g.gamma;
          sum.vega += g.vega;
        }
        return anyValid ? sum : null;
      }

      function renderChart(a, v) {
        const box = el('chart-container');
        const subbar = el('payoff-subbar');
        const strip = el('greeks-strip');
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
          if (a.empty) {
            box.innerHTML = '<p class="opstra-empty">' + esc(a.reason) + '</p>';
            return;
          }
          const decDig = greeksInDecimals ? 4 : 2;
          const rows = a.rows.map(r => {
            const p = v.positions.find(x => x.id === r.id);
            const lots = p ? p.remainingLots : 1;
            const sg = scaleRowGreeks(r, p);
            const posLbl = (r.side === 1 ? '+' : '-') + lots + 'x ' + isoToOpstraExpiry(r.expiry) + ' ' + (r.type === 'FUT' ? 'FUT' : r.strike + r.type);
            return [
              esc(posLbl),
              r.iv === null ? '-' : numFixed(r.iv, 2),
              sg ? numFixed(sg.delta, decDig) : '-',
              sg ? numFixed(sg.theta, 2) : '-',
              sg ? numFixed(sg.gamma, greeksInDecimals ? 4 : 2) : '-',
              sg ? numFixed(sg.vega, 2) : '-',
            ];
          });
          const totals = computeDisplayTotals(a, v);
          if (totals) {
            rows.push([
              '',
              '<strong>Positional Greeks</strong>',
              '<strong>' + numFixed(totals.delta, decDig) + '</strong>',
              '<strong>' + numFixed(totals.theta, 2) + '</strong>',
              '<strong>' + numFixed(totals.gamma, greeksInDecimals ? 4 : 2) + '</strong>',
              '<strong>' + numFixed(totals.vega, 2) + '</strong>',
            ]);
          }
          box.innerHTML =
            table(['Position', 'IV', 'Delta', 'Theta', 'Gamma', 'Vega'], rows, 'opstra-analysis-table opstra-greeks-table') +
            '<div class="opstra-greeks-checks">' +
            '<label class="opstra-check-item"><input type="checkbox" id="opstra-greeks-decimals" ' + (greeksInDecimals ? 'checked' : '') + '> <span>Greeks in Decimals</span></label>' +
            '<label class="opstra-check-item"><input type="checkbox" id="opstra-greeks-rs" ' + (greeksInRs ? 'checked' : '') + '> <span>Greeks in Rs</span></label>' +
            '</div>';
          const decChk = box.querySelector('#opstra-greeks-decimals');
          const rsChk = box.querySelector('#opstra-greeks-rs');
          if (decChk) decChk.onchange = () => {
            greeksInDecimals = decChk.checked;
            if (greeksInDecimals) greeksInRs = false;
            renderChart(a, v);
          };
          if (rsChk) rsChk.onchange = () => {
            greeksInRs = rsChk.checked;
            if (greeksInRs) greeksInDecimals = false;
            renderChart(a, v);
          };
          return;
        }

        // Exact Opstra P&L Tab: Position | Entry Price | Current Price | Exit Price | P&L
        const pnlRows = v.positions.map(p => {
          const lots = p.closed ? p.lots : p.remainingLots;
          const posLbl = (p.side === 1 ? '+' : '-') + lots + 'x ' + isoToOpstraExpiry(p.expiry) + ' ' + (p.type === 'FUT' ? 'FUT' : p.strike + p.type);
          const legPnl = p.closed ? p.realized : p.pnl;
          const cls = (legPnl ?? 0) >= 0 ? 'opstra-val-gain' : 'opstra-val-loss';
          return [
            esc(posLbl),
            trimZero(p.entry, 2),
            p.closed ? '-' : trimZero(p.mark, 2),
            p.closed ? trimZero(p.exit, 2) : '0',
            '<span class="' + cls + '">' + trimZero(legPnl ?? 0, 2) + '</span>',
          ];
        });
        if (pnlRows.length) {
          const totVal = v.realized + v.unrealized;
          pnlRows.push([
            '',
            '',
            '',
            '<strong>Total P&amp;L</strong>',
            '<strong class="' + (totVal >= 0 ? 'opstra-val-gain' : 'opstra-val-loss') + '">' + trimZero(totVal, 2) + '</strong>',
          ]);
        }
        box.innerHTML = pnlRows.length
          ? table(['Position', 'Entry Price', 'Current Price', 'Exit Price', 'P&L'], pnlRows, 'opstra-analysis-table opstra-pnl-table')
          : '<p class="opstra-empty">No positions added yet.</p>';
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

      function aliasesFor(sym) {
        return COMPANY_ALIASES[String(sym || '').toUpperCase()] || [];
      }

      function primaryNameFor(sym) {
        const list = aliasesFor(sym);
        return list.length ? list[0] : '';
      }

      function matchesQuery(sym, und, qUpper) {
        if (!qUpper) return true;
        const sU = String(sym || '').toUpperCase();
        const uU = String(und || '').toUpperCase();
        if (sU.includes(qUpper) || uU.includes(qUpper)) return true;
        return aliasesFor(sU).some(a => a.includes(qUpper));
      }

      function buildSelectableCatalogue() {
        const map = new Map();
        // Preferred indices first
        for (const x of brokerInstruments) {
          if (x.chainAvailable === false) continue;
          if (x.exchange === 'nse_fo' || (x.exchange === 'bse_fo' && x.symbol === 'SENSEX')) {
            const key = x.exchange + '|' + x.symbol;
            if (!map.has(key)) map.set(key, x);
          }
        }
        for (const sym of symbols) {
          const key = 'nse_fo|' + sym;
          if (!map.has(key)) map.set(key, { symbol: sym, underlying: sym, exchange: 'nse_fo', kind: ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTYNXT50'].includes(sym) ? 'index' : 'stock' });
        }
        if (!map.has('nse_fo|NIFTY')) map.set('nse_fo|NIFTY', { symbol: 'NIFTY', underlying: 'NIFTY', exchange: 'nse_fo', kind: 'index', lotSize: 65 });
        return [...map.values()];
      }

      function findMatchingInstruments(query) {
        const q = String(query || '').trim().toUpperCase();
        const all = buildSelectableCatalogue();
        // Also allow explicit BSE index lookup (e.g. BANKEX, SENSEX50)
        const extras = brokerInstruments.filter(x => x.exchange === 'bse_fo' && x.kind === 'index' && x.symbol !== 'SENSEX');
        const pool = q ? [...all, ...extras].filter(x => matchesQuery(x.symbol, x.underlying, q)) : all;
        const dedup = [];
        const seen = new Set();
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
            const aIdx = a.kind === 'index' ? 0 : 1;
            const bIdx = b.kind === 'index' ? 0 : 1;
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
        const box = el('search-matches');
        const input = el('symbol-search');
        if (!box || !input) return;
        if (!comboOpen) {
          box.hidden = true;
          input.setAttribute('aria-expanded', 'false');
          return;
        }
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

      function pickPreferredBrokerExpiry(expRes, preferIso = '', refEndIso = '') {
        const list = expRes?.expiries || [];
        if (!list.length) return '';
        if (preferIso) {
          const exact = list.find(x => brokerCodeToIso(x) === preferIso);
          if (exact) return exact;
        }
        const cutoff = refEndIso || todayIST();
        const nonExpired = list.find(x => {
          const iso = brokerCodeToIso(x);
          return iso && iso >= cutoff;
        });
        return nonExpired || list[0];
      }

      async function syncAvailableExpiries(force = false) {
        if (!s || !d) return;
        const exch = fnoExch();
        const key = [exch, s.symbol, s.start, s.end].join('|');
        if (!force && expirySyncKey === key && availableExpiries.length) return;
        expirySyncKey = key;
        try {
          const j = await brokerApi('expiries?' + new URLSearchParams({ underlying: s.symbol, exch, start: s.start, end: s.end }));
          if (!s || [fnoExch(), s.symbol, s.start, s.end].join('|') !== key) return;
          if (Array.isArray(j.expiryDetails)) {
            for (const item of j.expiryDetails) if (item.iso) brokerExpiryDetails[item.iso] = item;
          }
          const isos = (j.expiries || []).map(brokerCodeToIso).filter(Boolean);
          availableExpiries = [...new Set(isos)].sort();
          renderExpirySelectOnly();
        } catch {}
      }

      function pickDefaultLoadedExpiry(loadedExps) {
        if (!loadedExps.length) return '';
        const cursorDay = s?.cursor?.slice(0, 10) || '';
        const isAtClose = String(s?.cursor || '').endsWith('T15:30');
        const active = loadedExps.find(e => (isAtClose ? e > cursorDay : e >= cursorDay));
        return active || loadedExps[0];
      }

      function renderExpirySelectOnly() {
        if (!s || !d || !el('expiry-select')) return;
        const loadedExps = [...new Set(d.contracts.filter(q => q.symbol === s.symbol && q.type !== 'FUT').map(q => q.expiry))].sort();
        const allExps = [...new Set([...loadedExps, ...availableExpiries])].sort();
        if (!viewExpiry || !loadedExps.includes(viewExpiry)) viewExpiry = pickDefaultLoadedExpiry(loadedExps) || allExps[0] || '';
        el('expiry-select').innerHTML = allExps
          .map(e => '<option value="' + esc(e) + '" ' + (e === viewExpiry ? 'selected' : '') + '>' + esc(isoToOpstraExpiry(e)) + '</option>')
          .join('');
      }

      async function fetchBestIntradayReplay({ sym, exch, anchorDay = '', preferExpiryIso = '', hasOpenLegs = false }) {
        const now = todayIST();
        const recentStart = defaultMinuteStartIST(now);
        const isLocalOrigin = /^(127\.0\.0\.1|localhost)$/i.test(root.location?.hostname || '');
        const hasLiveApi = isLocalOrigin || Boolean(await probeLocalBackend());

        async function tryWindow(winStart, winEnd, prefExp) {
          if (!winStart || !winEnd || winStart > winEnd) return null;
          try {
            const expRes = await brokerApi('expiries?' + new URLSearchParams({ underlying: sym, exch, start: winStart, end: winEnd }));
            if (Array.isArray(expRes?.expiryDetails)) {
              for (const item of expRes.expiryDetails) if (item.iso) brokerExpiryDetails[item.iso] = item;
            }
            if (expRes?.historicalOnly && !expRes?.parquetMinuteAvailable && !(expRes?.minuteExpiries && expRes.minuteExpiries.length)) return null;
            const minutePool = expRes?.minuteExpiries?.length ? { ...expRes, expiries: expRes.minuteExpiries } : expRes;
            const chosenExp = pickPreferredBrokerExpiry(minutePool, prefExp, winEnd);
            if (!chosenExp) return null;
            const j = await brokerApi('replay?' + new URLSearchParams({ underlying: sym, exch, expiry: chosenExp, start: winStart, end: winEnd }));
            if (rawHasSubdayBars(j?.dataset, sym)) {
              return { dataset: j.dataset, chosenExp, expRes, notice: j.notice, winStart, winEnd };
            }
          } catch {}
          return null;
        }

        if (hasLiveApi && anchorDay && anchorDay < recentStart && !(exch === 'bse_fo' && !brokerAuth.connected && anchorDay > '2026-10-23')) {
          const rawEnd = addCalendarDays(anchorDay, 4);
          const hitAnchor = await tryWindow(anchorDay, rawEnd > now ? now : rawEnd, preferExpiryIso);
          if (hitAnchor) return hitAnchor;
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

        if (hasLiveApi) {
          try {
            const st = await brokerApi('market-status?' + new URLSearchParams({ underlying: sym, exch }));
            const pqLatest = st.parquetCoverage?.symbols?.[0]?.latestDate || '2026-10-23';
            const hitParquet = await tryWindow(addCalendarDays(pqLatest, -3), pqLatest, '');
            if (hitParquet) return hitParquet;
          } catch {}
        }

        return null;
      }

      async function setTimeframe(tf, pendingStepDir = 0) {
        const nextTf = Number(tf);
        if (![1, 5, 15, 30, 1440].includes(nextTf)) return;
        const wasPlaying = Boolean(timer);
        pause();
        activeTimeframe = nextTf;
        if (nextTf < 1440) preferredIntradayTf = nextTf;
        if (el('timeframe')) el('timeframe').value = String(nextTf);

        if (!s || !d) return;

        // If user switches to 1 Day while on a 1–2 day live intraday feed, upgrade to multi-day history so 1D stepping/play works across full trading days!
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
          msg('Loading 1-minute ' + sym + ' data…', true);
          const res = await fetchBestIntradayReplay({ sym, exch, anchorDay, preferExpiryIso: viewExpiry, hasOpenLegs: Boolean(s.events?.length) });
          if (myTfSeq !== tfSwitchSeq) return;
          if (res?.dataset) {
            availableExpiries = [...new Set((res.expRes?.expiries || []).map(brokerCodeToIso).filter(Boolean))].sort();
            activeTimeframe = nextTf;
            adopt(res.dataset, null, null, true);
            activeTimeframe = nextTf;
            const matchDayFrame = P.frames(d, s).find(t => t.startsWith(anchorDay));
            if (matchDayFrame && matchDayFrame !== s.cursor) s = P.advance(d, s, matchDayFrame);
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
            if (el('timeframe')) el('timeframe').value = '1440';
          }
          render();
          msg('1-minute intraday bars unavailable in offline cache for ' + sym + '; 1 Day timeframe active.');
          return;
        }

        render();
        if (wasPlaying && P.frames(d, s).length > 1) el('btn-play').click();
      }

      async function switchExpiry(targetIso) {
        if (!s || !d || !targetIso) return;
        pause();
        const myExpSeq = ++expirySwitchSeq;
        const alreadyOnDay = (d.byFrame.get(s.symbol + '|' + s.cursor) || []).some(q => q.expiry === targetIso && q.type !== 'FUT');
        if (alreadyOnDay) {
          viewExpiry = targetIso;
          chainPage = 1;
          host.dataset.centeredChainKey = '';
          render();
          return;
        }
        const anyFrameInLoaded = P.frames(d, s).find(t => (d.byFrame.get(s.symbol + '|' + t) || []).some(q => q.expiry === targetIso && q.type !== 'FUT'));
        if (anyFrameInLoaded) {
          viewExpiry = targetIso;
          chainPage = 1;
          host.dataset.centeredChainKey = '';
          change(P.advance(d, s, anyFrameInLoaded));
          return;
        }

        const exch = fnoExch(), sym = s.symbol, prevCursor = s.cursor, code = isoToBrokerCode(targetIso), now = todayIST();
        let reqStart = s.start, reqEnd = s.end;
        if (targetIso < reqStart) {
          reqStart = defaultMinuteStartIST(targetIso);
          reqEnd = targetIso;
        } else if (reqEnd > targetIso) {
          reqEnd = targetIso;
        }
        if (d.kind === 'daily' && targetIso >= '2020-03-02') {
          reqStart = targetIso < now ? defaultMinuteStartIST(targetIso) : defaultMinuteStartIST(now);
          reqEnd = targetIso < now ? targetIso : now;
        }

        const reqGen = ++generation;
        chainRows = [];
        el('chain-body').innerHTML = '<tr><td colspan="11" class="opstra-empty">Loading ' + esc(sym + ' ' + isoToOpstraExpiry(targetIso)) + '…</td></tr>';
        try {
          const keepTf = activeTimeframe;
          const j = await brokerApi('replay?' + new URLSearchParams({ underlying: sym, exch, expiry: code, start: reqStart, end: reqEnd }));
          if (myExpSeq !== expirySwitchSeq || reqGen !== generation) return;
          adopt(j.dataset, null, null, true);
          viewExpiry = targetIso;
          chainPage = 1;
          if (d.kind !== 'daily' && keepTf < 1440) activeTimeframe = keepTf;
          const frames = P.frames(d, s);
          const desiredTs = frames.includes(prevCursor)
            ? prevCursor
            : frames.find(t => t.slice(11) === prevCursor.slice(11) && t.slice(0, 10) <= targetIso) || frames.at(-1);
          if (desiredTs && desiredTs !== s.cursor && desiredTs >= (s.events.at(-1)?.at || frames[0])) {
            s = P.advance(d, s, desiredTs);
          }
          host.dataset.centeredChainKey = '';
          render();
          persist();
        } catch (err) {
          if (myExpSeq !== expirySwitchSeq) return;
          render();
          msg('Could not load expiry ' + isoToOpstraExpiry(targetIso) + ': ' + (err.message || String(err)), true);
        }
      }

      // Crisp inline SVG icons matching Opstra's 5 position row actions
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

        // Show ~35 strikes around ATM for fast compact scanning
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
          const ceKey = ce ? 'CE|' + k : '';
          const peKey = pe ? 'PE|' + k : '';
          const ceSel = ceKey ? pendingDrawerLegs.get(ceKey)?.side : 0;
          const peSel = peKey ? pendingDrawerLegs.get(peKey)?.side : 0;
          const cOiPct = ce && Number.isFinite(ce.oi) ? Math.min(100, Math.round((ce.oi / maxCallOi) * 100)) : 0;
          const pOiPct = pe && Number.isFinite(pe.oi) ? Math.min(100, Math.round((pe.oi / maxPutOi) * 100)) : 0;
          const isAtm = k === atmStrike;
          const ceIdx = ce ? chainRows.indexOf(ce) : -1;
          const peIdx = pe ? chainRows.indexOf(pe) : -1;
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
        const loadedExpiries = [...new Set(d.contracts.filter(q => q.symbol === s.symbol && q.type !== 'FUT').map(q => q.expiry))].sort();
        if (!loadedExpiries.includes(viewExpiry)) viewExpiry = pickDefaultLoadedExpiry(loadedExpiries);
        chainRows = all.filter(q => q.expiry === viewExpiry);

        const spot = d.spots.get(s.symbol + '|' + s.cursor);
        const future = currentFuture();
        const atmInfo = computeAtmSummary(spot, future);
        const v = P.valuation(d, s);
        const a = analysis(atmInfo.atmIvPct);
        const frames = P.frames(d, s);
        const base = resolution();

        // Underlying combobox & hidden native select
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

        // Expiry dropdown
        renderExpirySelectOnly();

        // 5 Pills (Exact Opstra)
        el('val-spot').textContent = Number.isFinite(spot) ? trimZero(spot, 2) : (Number.isFinite(future?.close) ? trimZero(future.close, 2) : '—');
        el('val-future').textContent = el('chain-fut-price').textContent = Number.isFinite(future?.close) ? trimZero(future.close, 2) : '—';
        el('val-lot').textContent = lotVal ? String(lotVal) : '—';
        el('val-iv').textContent = Number.isFinite(atmInfo.atmIvPct) ? trimZero(atmInfo.atmIvPct, 2) : '—';
        el('btn-iv-chart').textContent = s.symbol + ' IV Chart';
        el('chart-title').textContent = s.symbol;

        // 2 Dates & Centered Clock
        el('start-date').value = s.start;
        el('start-date').max = todayIST();
        el('payoff-date').value = payoffDate || a.expiry || viewExpiry;
        el('payoff-date').min = s.cursor.slice(0, 10);
        el('payoff-date').max = a.expiry || viewExpiry;
        el('sim-clock').textContent = formatOpstraClock(s.cursor);
        el('chain-title').textContent = (viewExpiry ? isoToOpstraExpiry(viewExpiry) : s.symbol) + ' - Option Chain';

        // Playback 13 controls: 5 Timeframes (1m, 5m, 15m, 30m, 1D), 3 Speeds (1s, 3s, 5s)
        const isDailyOnly = d.kind === 'daily' || d.metadata?.resolution === 'daily close';
        const effTf = isDailyOnly ? 1440 : activeTimeframe;
        const playback = root.IWSMSimulatorPlayback.describe({ kind: d.kind, frames, cursor: s.cursor, exchange: exch, base, activeTimeframe: effTf });

        el('timeframe').value = String([1, 5, 15, 30, 1440].includes(effTf) ? effTf : 5);
        el('timeframe').disabled = false;
        el('speed').disabled = false;

        const uniqueDays = new Set(frames.map(t => t.slice(0, 10)));
        host.querySelectorAll('[data-mins]').forEach(b => {
          const n = +b.dataset.mins, amount = Math.abs(n);
          const needsIntradayUpgrade = amount !== 1440 && !hasGenuineSubdayBars(d, s);
          const canDayUpgrade = amount === 1440 && uniqueDays.size < 2 && !(s.events && s.events.length);
          const atBoundary = !needsIntradayUpgrade && !canDayUpgrade && frames.length >= 2 && (n < 0 ? s.cursor === frames[0] : s.cursor === frames.at(-1));
          const finerThanSource = !needsIntradayUpgrade && d.kind === 'intraday' && frames.length >= 2 && amount !== 1440 && amount < base;
          b.disabled = atBoundary || finerThanSource;
          b.setAttribute('aria-label', (n < 0 ? 'Back ' : 'Forward ') + (amount === 1440 ? '1 day' : amount + ' minutes'));
        });
        el('btn-play').disabled = !playback.canPlay;
        if (!timer) el('btn-play').textContent = playback.restart ? '↻ REPLAY' : '▶ PLAY';
        el('btn-fut-buy').disabled = el('btn-fut-sell').disabled = !future;

        // Middle section: EXACT Opstra behavior — hidden when 0 positions, shown when >= 1 position!
        const hasPositions = v.positions.length > 0;
        const midSec = el('middle-section');
        if (midSec) midSec.hidden = !hasPositions;

        if (hasPositions) {
          // Compact Opstra Position Rows with 5 inline icons
          el('positions-list').innerHTML = v.positions.map((p, i) => {
            const lots = p.closed ? p.lots : p.remainingLots;
            const pnlVal = p.closed ? p.realized : p.pnl;
            const pnlCls = (pnlVal ?? 0) > 0.005 ? 'opstra-val-gain' : (pnlVal ?? 0) < -0.005 ? 'opstra-val-loss' : '';
            const label = (p.side === 1 ? '+' : '-') + lots + 'x ' + isoToOpstraExpiry(p.expiry) + ' ' + (p.type === 'FUT' ? 'FUT' : p.strike + p.type);
            const activeDotCls = p.enabled !== false ? 'opstra-dot-toggle is-on' : 'opstra-dot-toggle';
            return (
              '<div class="opstra-position-row' + (p.enabled === false ? ' is-excluded' : '') + (p.closed ? ' is-closed' : '') + '">' +
              '<div class="opstra-pos-text">' +
              '<span class="opstra-pos-name">' + esc(label) + '</span>' +
              ' - ₹ ' + trimZero(p.entry, 2) + ' ' +
              '<span class="opstra-pos-pnl ' + pnlCls + '">(' + trimZero(pnlVal ?? 0, 0) + ')</span>' +
              '</div>' +
              '<div class="opstra-pos-actions">' +
              (!p.closed
                ? '<button type="button" class="' + activeDotCls + '" data-position="' + i + '" data-act="toggle" title="' + (p.enabled !== false ? 'Exclude leg' : 'Include leg') + '" aria-label="Toggle ' + esc(label) + '">●</button>' +
                  '<button type="button" class="opstra-act-icon opstra-act-edit" data-position="' + i + '" data-act="edit" title="Edit position" aria-label="Edit ' + esc(label) + '">' + ICON_EDIT + '</button>' +
                  '<button type="button" class="opstra-act-icon opstra-act-flip" data-position="' + i + '" data-act="reverse" title="Reverse Buy/Sell" aria-label="Reverse ' + esc(label) + '">' + ICON_FLIP + '</button>' +
                  '<button type="button" class="opstra-act-icon opstra-act-exit" data-position="' + i + '" data-act="risk" title="Exit position / Stop-Loss" aria-label="Exit ' + esc(label) + '">' + ICON_EXIT + '</button>'
                : '<span class="opstra-closed-pill">CLOSED</span>') +
              '<button type="button" class="opstra-act-icon opstra-act-del" data-position="' + i + '" data-act="remove" title="Delete position" aria-label="Delete ' + esc(label) + '">' + ICON_TRASH + '</button>' +
              '</div>' +
              '</div>'
            );
          }).join('');

          // 4 Exact Summary Metrics
          const risk = a.risk, mixedEst = a.mixedExpiryEstimate;
          if (risk?.available) {
            el('metric-maxprofit').textContent = moneySigned(risk.maxProfit);
            el('metric-maxprofit').className = risk.maxProfit > 0 ? 'opstra-val-gain' : '';
            el('metric-maxloss').textContent = risk.maxLoss === Infinity ? '₹ Undefined' : moneySigned(risk.maxLoss ? -Math.abs(risk.maxLoss) : 0);
            el('metric-maxloss').className = risk.maxLoss > 0 && risk.maxLoss !== Infinity ? 'opstra-val-loss' : '';
            el('metric-breakevens').textContent = risk.breaks?.length ? risk.breaks.map(x => Number(x).toFixed(1)).join(' - ') : '—';
          } else if (mixedEst) {
            el('metric-maxprofit').textContent = moneySigned(mixedEst.maxProfit);
            el('metric-maxprofit').className = mixedEst.maxProfit > 0 ? 'opstra-val-gain' : '';
            el('metric-maxloss').textContent = moneySigned(-Math.abs(mixedEst.maxLoss));
            el('metric-maxloss').className = mixedEst.maxLoss > 0 ? 'opstra-val-loss' : '';
            el('metric-breakevens').textContent = mixedEst.breaks?.length ? mixedEst.breaks.map(x => Number(x).toFixed(1)).join(' - ') : '—';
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

          // Bottom 4 Positional Greeks (exact Opstra scaling: Delta & Gamma *100 per lot, Theta & Vega per position!)
          const dispTotals = computeDisplayTotals(a, v);
          el('pos-delta').textContent = dispTotals ? numFixed(dispTotals.delta, 2) : '—';
          el('pos-theta').textContent = dispTotals ? numFixed(dispTotals.theta, 2) : '—';
          el('pos-gamma').textContent = dispTotals ? numFixed(dispTotals.gamma, 2) : '—';
          el('pos-vega').textContent = dispTotals ? numFixed(dispTotals.vega, 2) : '—';

          renderChart(a, v);
        }

        // Option Chain (Exact 11 Columns, Peak OI highlight, Green ATM row, Opstra 0..100 Delta, Pagination)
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

        // Pagination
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
          if (!q || !(q.close > 0)) {
            return '<td class="opstra-td-act"><button type="button" class="opstra-btn-buysell is-disabled" disabled>BUY/SELL</button></td>';
          }
          const idx = chainRows.indexOf(q);
          const dis = q.volume === 0 ? 'disabled title="Zero volume at this timestamp"' : '';
          return (
            '<td class="opstra-td-act">' +
            '<button type="button" class="opstra-btn-buysell ' + (isCall ? 'opstra-btn-call' : 'opstra-btn-put') + '" data-quote="' + idx + '" ' + dis + ' aria-label="Buy or Sell ' + q.strike + ' ' + sideType + '">BUY/SELL</button>' +
            '</td>'
          );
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
          : '<tr><td colspan="11" class="opstra-empty">No option quotes available for ' + esc(viewExpiry ? isoToOpstraExpiry(viewExpiry) : s.symbol) + '.</td></tr>';

        const chainContextKey = (s.symbol || '') + '|' + (viewExpiry || '') + '|' + chainPageSize + '|' + chainPage;
        if (host.dataset.centeredChainKey !== chainContextKey) {
          host.dataset.centeredChainKey = chainContextKey;
          centerAtmRowInScroll(false);
        }

        renderDrawer(allStrikes, spot, future, atmInfo.atmStrike, refForChain, useFutForChain, Math.max(1, maxCallOi), Math.max(1, maxPutOi));
      }

      function centerAtmRowInScroll(smooth = false) {
        const scroller = el('chain-scroll');
        const atmRow = scroller && scroller.querySelector('.opstra-row-atm');
        if (!scroller || !atmRow || scroller.scrollHeight <= scroller.clientHeight) return;
        const headH = scroller.querySelector('thead')?.offsetHeight || 40;
        const visibleBodyH = Math.max(80, scroller.clientHeight - headH);
        const targetTop = Math.max(0, atmRow.offsetTop - headH - visibleBodyH / 2 + atmRow.offsetHeight / 2);
        if (smooth && typeof scroller.scrollTo === 'function') scroller.scrollTo({ top: targetTop, behavior: 'smooth' });
        else scroller.scrollTop = targetTop;
      }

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
        if (last.status === 'rejected') {
          change(next);
          throw Error(last.reason);
        }
        change(next);
      }

      // Opstra's Clean Add Position Modal
      function ticket(q, side = 1) {
        if (!q) throw Error('Exact quote unavailable.');
        const dom = dialog(
          'Add Position',
          '<p class="opstra-ticket-sub"><strong>' + esc(s.symbol + ' ' + isoToOpstraExpiry(q.expiry) + ' ' + (q.type === 'FUT' ? 'FUT' : q.strike + q.type)) + '</strong> · LTP ₹ ' + trimZero(q.close, 2) + '</p>' +
            '<form class="opstra-simple-ticket">' +
            '<div class="opstra-ticket-row">' +
            '<button type="button" data-side="1">BUY</button>' +
            '<button type="button" data-side="-1">SELL</button>' +
            '<button type="button" data-lots="-1" aria-label="Decrease lots">−</button>' +
            '<input name="lots" type="number" min="1" max="1000" aria-label="Lot quantity" value="' + esc(el('chain-lots').value) + '" required>' +
            '<button type="button" data-lots="1" aria-label="Increase lots">+</button>' +
            '</div>' +
            '<label>Entry Price (₹)<input name="premium" type="number" min="0" step="0.05" value="' + q.close + '" required></label>' +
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

      function editLegDialog(p) {
        const expiries = [...new Set(d.contracts.filter(q => q.symbol === s.symbol && (p.type === 'FUT' ? q.type === 'FUT' : q.type !== 'FUT')).map(q => q.expiry))].sort();
        const strikesFor = (exp, tp) => [...new Set((d.byFrame.get(s.symbol + '|' + s.cursor) || []).filter(q => q.expiry === exp && q.type === tp).map(q => q.strike))].sort((a, b) => a - b);
        const initStrikes = strikesFor(p.expiry, p.type);
        const dom = dialog(
          'Edit Position',
          '<form>' +
            '<div class="opstra-fields">' +
            '<label>Side<select name="side"><option value="1" ' + (p.side === 1 ? 'selected' : '') + '>BUY (+)</option><option value="-1" ' + (p.side === -1 ? 'selected' : '') + '>SELL (−)</option></select></label>' +
            '<label>Type<select name="type"><option value="CE" ' + (p.type === 'CE' ? 'selected' : '') + '>CE</option><option value="PE" ' + (p.type === 'PE' ? 'selected' : '') + '>PE</option><option value="FUT" ' + (p.type === 'FUT' ? 'selected' : '') + '>FUT</option></select></label>' +
            '<label>Expiry<select name="expiry">' + expiries.map(e => '<option value="' + esc(e) + '" ' + (e === p.expiry ? 'selected' : '') + '>' + esc(isoToOpstraExpiry(e)) + '</option>').join('') + '</select></label>' +
            '<label>Strike<select name="strike" ' + (p.type === 'FUT' ? 'disabled' : '') + '>' + (p.type === 'FUT' ? '<option value="0">FUT</option>' : options(initStrikes.length ? initStrikes : [p.strike], p.strike)) + '</select></label>' +
            '<label>Lots<input name="lots" type="number" min="1" max="1000" value="' + p.remainingLots + '" required></label>' +
            '<label>Entry Price (₹)<input name="entryPrice" type="number" min="0" step="0.05" value="' + p.entry + '" required></label>' +
            '</div>' +
            '<button type="submit">SAVE CHANGES</button>' +
            '</form>'
        );
        const f = dom.querySelector('form');
        const refreshStrikes = () => {
          const tp = f.elements.type.value, exp = f.elements.expiry.value;
          if (tp === 'FUT') {
            f.elements.strike.innerHTML = '<option value="0">FUT</option>';
            f.elements.strike.disabled = true;
          } else {
            const list = strikesFor(exp, tp);
            f.elements.strike.disabled = false;
            f.elements.strike.innerHTML = options(list.length ? list : [p.strike], list.includes(+f.elements.strike.value) ? +f.elements.strike.value : list[0] || p.strike);
          }
          const q = d.records.get([s.symbol, s.cursor, exp, tp, tp === 'FUT' ? 0 : +f.elements.strike.value].join('|'));
          if (q) f.elements.entryPrice.value = q.close;
        };
        f.elements.type.onchange = refreshStrikes;
        f.elements.expiry.onchange = refreshStrikes;
        f.elements.strike.onchange = () => {
          const tp = f.elements.type.value, exp = f.elements.expiry.value;
          const q = d.records.get([s.symbol, s.cursor, exp, tp, tp === 'FUT' ? 0 : +f.elements.strike.value].join('|'));
          if (q) f.elements.entryPrice.value = q.close;
        };
        f.onsubmit = guard(e => {
          e.preventDefault();
          editAtCursor();
          const tp = f.elements.type.value;
          change(P.modify(d, s, p.id, {
            side: +f.elements.side.value,
            type: tp,
            expiry: f.elements.expiry.value,
            strike: tp === 'FUT' ? 0 : +f.elements.strike.value,
            lots: +f.elements.lots.value,
            entryPrice: +f.elements.entryPrice.value,
          }));
          close();
        });
      }

      function riskDialog(p) {
        const dom = dialog(
          'Exit Position',
          '<p><strong>' + esc(isoToOpstraExpiry(p.expiry) + ' ' + (p.type === 'FUT' ? 'FUT' : p.strike + p.type)) + '</strong> · Entry ₹ ' + trimZero(p.entry, 2) + ' · Current ₹ ' + trimZero(p.mark, 2) + '</p>' +
            '<form>' +
            '<div class="opstra-fields">' +
            '<label>Exit Lots<input name="lots" type="number" min="1" max="' + p.remainingLots + '" value="' + p.remainingLots + '"></label>' +
            '<label>Exit Price (₹)<input name="exitPrice" type="number" min="0" step="0.05" value="' + (Number.isFinite(p.mark) ? p.mark : '') + '"></label>' +
            '<label>Stop-Loss (optional)<input name="stopLoss" type="number" min="0" step="any" value="' + (p.risk.stopLoss ?? '') + '"></label>' +
            '<label>Target (optional)<input name="target" type="number" min="0" step="any" value="' + (p.risk.target ?? '') + '"></label>' +
            '</div>' +
            '<div class="opstra-data-actions">' +
            '<button name="exit" type="submit">EXIT POSITION</button>' +
            '<button name="risk" type="submit" class="opstra-btn-outline">SAVE SL / TARGET</button>' +
            '</div>' +
            '</form>'
        );
        const f = dom.querySelector('form');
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

      async function refreshPayoffAndQuotes() {
        if (refreshInFlight || !s) return;
        refreshInFlight = true;
        try {
          if (d?.metadata?.quoteTiming?.startsWith('Snapshot')) {
            const exch = fnoExch();
            const code = isoToBrokerCode(viewExpiry);
            if (code) {
              const snap = await brokerApi('snapshot?' + new URLSearchParams({ underlying: s.symbol, expiry: code, exch }));
              adopt(snap.dataset, null, null, true, true);
              return;
            }
          }
          render();
        } catch {
          render();
        } finally {
          refreshInFlight = false;
        }
      }

      function renderIvAnalyticsModal() {
        const spot = d.spots.get(s.symbol + '|' + s.cursor);
        const fut = currentFuture();
        const refPrice = Number.isFinite(spot) && spot > 0 ? spot : fut?.close;
        const useFut = !(Number.isFinite(spot) && spot > 0) && Number.isFinite(fut?.close);
        const opts = chainRows.filter(q => q.type === 'CE');
        if (!opts.length || !Number.isFinite(refPrice)) {
          msg('No option quotes available for IV chart.');
          return;
        }
        const atmCall = [...opts].sort((a, b) => Math.abs(a.strike - refPrice) - Math.abs(b.strike - refPrice))[0];
        const histPoints = P.frames(d, s).filter(t => t <= s.cursor).map(t => {
          const sp = d.spots.get(s.symbol + '|' + t) ?? (d.byFrame.get(s.symbol + '|' + t) || []).find(x => x.type === 'FUT')?.close ?? null;
          const row = d.records.get([s.symbol, t, atmCall.expiry, 'CE', atmCall.strike].join('|'));
          const days = Math.max(0, (Date.parse(atmCall.expiry + 'T15:30:00+05:30') - M.instant(t)) / 86400000);
          const rate = (d.metadata.rate ?? s.settings.rate) / 100;
          const div = useFut ? rate : (d.metadata.dividend ?? s.settings.dividend) / 100;
          let ivPct = null;
          if (row && Number.isFinite(row.iv)) ivPct = row.iv;
          else if (row && Number.isFinite(sp) && sp > 0 && row.close > 0) {
            const solved = Q.impliedVolatility('CE', sp, atmCall.strike, days, row.close, rate, div);
            if (solved !== null) ivPct = solved * 100;
          }
          return { t, spot: sp, iv: ivPct };
        }).filter(x => Number.isFinite(x.spot) || Number.isFinite(x.iv));

        const validIv = histPoints.map(p => p.iv).filter(Number.isFinite);
        const validSp = histPoints.map(p => p.spot).filter(Number.isFinite);
        let chartHtml = '<p class="opstra-empty">Insufficient IV observations in this window.</p>';
        if (validIv.length || validSp.length) {
          const W = 680, H = 250, L = 58, R = 58, T = 22, B = 36, pw = W - L - R, ph = H - T - B;
          const spMin = Math.min(...(validSp.length ? validSp : [0])), spMax = Math.max(...(validSp.length ? validSp : [1]));
          const ivMin = Math.max(0, Math.min(...(validIv.length ? validIv : [10])) - 1), ivMax = Math.max(...(validIv.length ? validIv : [20])) + 1;
          const x = i => L + (histPoints.length <= 1 ? pw / 2 : (i / (histPoints.length - 1)) * pw);
          const ySp = v => T + (1 - (v - spMin) / (spMax - spMin || 1)) * ph;
          const yIv = v => T + (1 - (v - ivMin) / (ivMax - ivMin || 1)) * ph;
          const linePath = (fn, key) => {
            let open = false;
            return histPoints.map((p, i) => {
              if (!Number.isFinite(p[key])) { open = false; return ''; }
              const cmd = (open ? 'L' : 'M') + x(i).toFixed(1) + ',' + fn(p[key]).toFixed(1);
              open = true;
              return cmd;
            }).join(' ');
          };
          chartHtml =
            '<div class="opstra-iv-legend"><span style="color:var(--accent)">━ Underlying</span><span style="color:var(--gain)">━ ATM IV %</span></div>' +
            '<svg viewBox="0 0 ' + W + ' ' + H + '" class="opstra-iv-svg">' +
            [0, 0.25, 0.5, 0.75, 1].map(f => {
              const py = T + f * ph;
              return (
                '<line x1="' + L + '" y1="' + py + '" x2="' + (W - R) + '" y2="' + py + '" stroke="var(--border)" stroke-opacity="0.5"/>' +
                '<text x="' + (L - 6) + '" y="' + (py + 4) + '" text-anchor="end" fill="var(--accent)" font-size="10">' + numFixed(spMax - f * (spMax - spMin), 0) + '</text>' +
                '<text x="' + (W - R + 6) + '" y="' + (py + 4) + '" text-anchor="start" fill="var(--gain)" font-size="10">' + numFixed(ivMax - f * (ivMax - ivMin), 1) + '%</text>'
              );
            }).join('') +
            '<path d="' + linePath(ySp, 'spot') + '" fill="none" stroke="var(--accent)" stroke-width="2"/>' +
            '<path d="' + linePath(yIv, 'iv') + '" fill="none" stroke="var(--gain)" stroke-width="2.2"/>' +
            '<text x="' + L + '" y="' + (H - 10) + '" fill="var(--muted)" font-size="10">' + esc(histPoints[0]?.t || '') + '</text>' +
            '<text x="' + (W - R) + '" y="' + (H - 10) + '" text-anchor="end" fill="var(--muted)" font-size="10">' + esc(histPoints.at(-1)?.t || '') + '</text>' +
            '</svg>';
        }
        dialog(s.symbol + ' IV Chart', chartHtml, true);
      }

      function newSimulation(preferred) {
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
            note.textContent = 'Select valid Start and End dates (on or before ' + now + ').';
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
          const spanDays = (Date.parse(values.end) - Date.parse(values.start)) / 86400000;
          const submitBtn = f.querySelector('[type=submit]');
          submitBtn.disabled = true;
          note.textContent = 'Loading ' + choice.symbol + '…';
          try {
            if (archiveFallbackOnly || (!parquetMinuteAvailable && spanDays > 6 && choice.exchange === 'nse_fo')) {
              const win = resolveArchiveWindow(choice.symbol, values.start, values.end);
              try { await loadRecorded(choice.symbol, win.start, win.end); }
              catch { const lw = resolveArchiveWindow(choice.symbol); await loadRecorded(choice.symbol, lw.start, lw.end); }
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
            adopt(j.dataset);
            close();
          } catch (err) {
            if (choice.exchange === 'nse_fo') {
              try {
                const win = resolveArchiveWindow(choice.symbol, values.start, values.end);
                await loadRecorded(choice.symbol, win.start, win.end);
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
        const choice = instrumentChoice(value), cursor = s.cursor, start = s.start, end = s.end;
        const mySwitch = ++switchSeq;
        loading = true;
        if (el('symbol-search')) el('symbol-search').disabled = true;
        pause();
        msg('Loading ' + choice.symbol + ' option chain…', true);
        const request = ++generation;
        try {
          const now = todayIST(), defaultStart = defaultMinuteStartIST(now);
          const isDifferentSymbol = choice.symbol !== s.symbol || choice.exchange !== fnoExch();
          let reqStart = start, reqEnd = end;
          if (!reqStart || !reqEnd || d.kind === 'daily' || (Date.parse(now) - Date.parse(reqEnd)) / 86400000 > 6 || (Date.parse(reqEnd) - Date.parse(reqStart)) / 86400000 > 6 || isDifferentSymbol) {
            reqStart = defaultStart;
            reqEnd = now;
          }
          if (choice.exchange === 'bse_fo' && !brokerAuth.connected) {
            try {
              const stBse = await brokerApi('market-status?' + new URLSearchParams({ underlying: choice.symbol, exch: 'bse_fo' }));
              const pqLatest = stBse.parquetCoverage?.symbols?.[0]?.latestDate;
              if (pqLatest && reqEnd > pqLatest) {
                reqEnd = pqLatest;
                reqStart = addCalendarDays(pqLatest, -2);
              }
            } catch {}
          }
          const exp = await brokerApi('expiries?' + new URLSearchParams({ underlying: choice.symbol, exch: choice.exchange, start: reqStart, end: reqEnd }));
          if (mySwitch !== switchSeq || request !== generation) return;
          if (Array.isArray(exp.expiryDetails)) for (const item of exp.expiryDetails) if (item.iso) brokerExpiryDetails[item.iso] = item;
          availableExpiries = [...new Set((exp.expiries || []).map(brokerCodeToIso).filter(Boolean))].sort();
          const selected = pickPreferredBrokerExpiry(exp, isDifferentSymbol ? '' : viewExpiry, reqEnd);
          if (!selected) throw Error('No available expiry for ' + choice.symbol);
          let j;
          try {
            j = await brokerApi('replay?' + new URLSearchParams({ underlying: choice.symbol, exch: choice.exchange, expiry: selected, start: reqStart, end: reqEnd }));
          } catch (firstErr) {
            if (reqStart === defaultStart && reqEnd === now) throw firstErr;
            j = await brokerApi('replay?' + new URLSearchParams({ underlying: choice.symbol, exch: choice.exchange, expiry: selected, start: defaultStart, end: now }));
          }
          if (mySwitch !== switchSeq || request !== generation) return;
          adopt(j.dataset);
          if (!isDifferentSymbol) {
            const at = P.frames(d, s).find(t => t >= cursor && Number.isFinite(d.spots.get(s.symbol + '|' + t)));
            if (at && at !== s.cursor) change(P.advance(d, s, at));
          }
          msg('');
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
                  if (mySwitch === switchSeq) {
                    adopt(jPq.dataset);
                    msg('');
                    return;
                  }
                }
              }
            } catch {}
          }
          if (choice.exchange === 'nse_fo') {
            try {
              const win = resolveArchiveWindow(choice.symbol, isDifferentSymbol ? '' : start, isDifferentSymbol ? '' : end);
              try { await loadRecorded(choice.symbol, win.start, win.end); }
              catch { const lw = resolveArchiveWindow(choice.symbol); await loadRecorded(choice.symbol, lw.start, lw.end); }
              msg('');
              return;
            } catch {}
          }
          render();
          msg(choice.symbol + ': ' + e.message, true);
        } finally {
          if (mySwitch === switchSeq) {
            loading = false;
            if (el('symbol-search')) el('symbol-search').disabled = false;
            if (el('symbol-select')) el('symbol-select').disabled = false;
          }
        }
      }

      // === Wire All Interactive Events ===

      // Top 3 header buttons
      el('btn-new').onclick = () => newSimulation();

      el('btn-simulations').onclick = guard(async () => {
        generation++;
        pause();
        await saveQueue.catch(() => {});
        const rows = db ? await db.list() : [];
        const dom = dialog(
          'Saved Simulations',
          '<div class="opstra-saved-list">' +
            (rows.map((x, i) => '<button type="button" class="opstra-saved-item" data-study="' + i + '">' + esc(x.name) + '</button>').join('') || '<p class="opstra-empty">No saved simulations yet.</p>') +
            '</div>' +
            '<div class="opstra-data-actions">' +
            '<button type="button" id="opstra-modal-export">Export Current JSON</button>' +
            '<label class="opstra-btn-outline opstra-file-lbl">Import JSON<input type="file" id="opstra-modal-restore" accept=".json" hidden></label>' +
            '</div>'
        );
        dom.onclick = guard(e => {
          if (e.target.dataset.study !== undefined) {
            restore(rows[+e.target.dataset.study]);
            close();
          }
        });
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

      el('btn-liquidity').onclick = () =>
        dialog(
          'Liquidity & Simulation Guidelines',
          '<p><strong>Paper Simulation Only:</strong> All trades execute strictly inside IWSM\'s isolated paper ledger. No real broker orders are ever placed.</p>' +
            '<p><strong>Data Accuracy:</strong> Quotes originate from verified NSE/BSE exchange feeds and historical archives. Zero-volume bars block fills, and missing prices are shown as <code>-</code> rather than fabricated.</p>' +
            '<p><strong>Greeks &amp; Payoff:</strong> Implied Volatility and Option Greeks are calculated analytically via Black-Scholes (Spot basis) and Black-76 (Futures basis) with ACT/365 day count.</p>'
        );

      // Unified Searchable Combobox
      const symInput = el('symbol-search');
      const symCaret = el('symbol-caret');
      const symDrop = el('search-matches');

      symInput.addEventListener('focus', () => {
        comboOpen = true;
        comboFilter = '';
        symInput.select();
        renderComboDropdown();
      });
      symInput.addEventListener('input', e => {
        comboOpen = true;
        comboFilter = e.target.value || '';
        renderComboDropdown();
      });
      symInput.addEventListener('keydown', guard(async e => {
        if (e.key === 'Escape') {
          closeCombo(true);
          symInput.blur();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const q = (symInput.value || '').trim();
          if (!q) { closeCombo(true); return; }
          let matches = findMatchingInstruments(q);
          if (!matches.length) {
            await refreshInstruments().catch(() => {});
            matches = findMatchingInstruments(q);
          }
          if (!matches.length) {
            msg('No F&O contract matches "' + q.toUpperCase() + '".', true);
            return;
          }
          const picked = matches[0].exchange + '|' + matches[0].symbol;
          closeCombo(false);
          symInput.value = matches[0].symbol;
          symInput.blur();
          await switchInstrument(picked);
        }
      }));
      symCaret.addEventListener('click', () => {
        if (comboOpen) {
          closeCombo(true);
        } else {
          comboOpen = true;
          comboFilter = '';
          symInput.focus();
          renderComboDropdown();
        }
      });
      symDrop.addEventListener('click', guard(async e => {
        const btn = e.target.closest('[data-pick-symbol]');
        if (!btn) return;
        const picked = btn.dataset.pickSymbol;
        const ch = instrumentChoice(picked);
        closeCombo(false);
        symInput.value = ch.symbol;
        await switchInstrument(picked);
      }));
      document.addEventListener('click', e => {
        if (comboOpen && !el('combobox')?.contains(e.target)) closeCombo(true);
      });
      el('symbol-select').onchange = guard(async () => { await switchInstrument(el('symbol-select').value); });

      // Dates & Expiry & Record
      el('start-date').onchange = guard(async () => {
        const day = el('start-date').value, now = todayIST();
        if (!day || day > now) { render(); return; }
        const at = P.frames(d, s).find(t => t.startsWith(day));
        if (at) { change(P.advance(d, s, at)); return; }
        const exch = fnoExch(), clampedEnd = addCalendarDays(day, 6) > now ? now : addCalendarDays(day, 6);
        const reqGen = ++generation;
        pause();
        msg('Loading ' + s.symbol + ' for ' + day + '…', true);
        try {
          const exp = await brokerApi('expiries?' + new URLSearchParams({ underlying: s.symbol, exch, start: day, end: clampedEnd }));
          if (reqGen !== generation) return;
          availableExpiries = [...new Set((exp.expiries || []).map(brokerCodeToIso).filter(Boolean))].sort();
          const chosenExp = pickPreferredBrokerExpiry(exp, viewExpiry, clampedEnd);
          if (chosenExp) {
            const j = await brokerApi('replay?' + new URLSearchParams({ underlying: s.symbol, exch, expiry: chosenExp, start: day, end: clampedEnd }));
            if (reqGen !== generation) return;
            adopt(j.dataset);
            msg('');
            return;
          }
        } catch {}
        if (exch === 'nse_fo') {
          try {
            const win = resolveArchiveWindow(s.symbol, day, clampedEnd);
            await loadRecorded(s.symbol, win.start, win.end);
            const jumpFrame = P.frames(d, s).find(t => t.slice(0, 10) >= day) || P.frames(d, s)[0];
            if (jumpFrame && jumpFrame !== s.cursor) change(P.advance(d, s, jumpFrame));
            msg('');
            return;
          } catch {}
        }
        render();
        msg('No data available on ' + day + '.');
      });

      el('payoff-date').onchange = guard(() => {
        const next = el('payoff-date').value;
        try {
          A.analyze(d, s, { basis, expiry: viewExpiry, payoffDate: next });
          payoffDate = next;
          render();
        } catch (e) {
          render();
          throw e;
        }
      });

      el('expiry-select').onchange = guard(async () => {
        pause();
        await switchExpiry(el('expiry-select').value);
      });

      el('btn-record').onclick = guard(async () => {
        recording = !recording;
        await persist();
        el('btn-record').classList.toggle('recording', recording);
        el('btn-record').innerHTML = recording ? '<span class="opstra-dot-red">■</span> STOP RECORDING' : '<span class="opstra-dot-red">●</span> RECORD SIMULATION';
        el('btn-record').setAttribute('aria-pressed', String(recording));
      });

      // 13 Playback Controls
      host.querySelectorAll('[data-mins]').forEach(b => {
        b.onclick = guard(async () => {
          pause();
          await frameStep(+b.dataset.mins);
        });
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
      el('speed').onchange = () => {
        const was = timer;
        pause();
        if (was) el('btn-play').click();
      };

      // Strategies, IV Chart & Get Option Chain
      el('btn-iv-chart').onclick = () => renderIvAnalyticsModal();

      el('btn-strategies').onclick = () => {
        const dom = dialog(
          'Strategies',
          '<div class="opstra-data-actions" id="opstra-categories">' +
            '<button type="button" data-outlook="All">All</button>' +
            '<button type="button" data-outlook="Bullish">Bullish</button>' +
            '<button type="button" data-outlook="Bearish">Bearish</button>' +
            '<button type="button" data-outlook="Neutral">Non-Directional</button>' +
            '</div>' +
            '<form>' +
            '<div class="opstra-fields">' +
            '<label>Search Strategy<input type="search" name="filter" placeholder="Straddle, Iron Condor, Spread…"></label>' +
            '<label>Lots<input name="lots" type="number" min="1" max="500" value="1" required></label>' +
            '</div>' +
            '<label class="opstra-strat-select-wrap">Select Strategy<select name="template" size="8">' +
            E.templates.map((t, i) => '<option value="' + i + '" ' + (i === 0 ? 'selected' : '') + '>' + esc(t.name + ' (' + t.outlook + ')') + '</option>').join('') +
            '</select></label>' +
            '<button type="submit">ADD STRATEGY</button>' +
            '</form>'
        );
        const f = dom.querySelector('form');
        let activeOutlook = 'All';
        function filterTemplates() {
          const q = (f.elements.filter.value || '').trim().toLowerCase();
          const filtered = E.templates.map((t, i) => ({ t, i })).filter(({ t }) => (activeOutlook === 'All' || t.outlook === activeOutlook) && (!q || t.name.toLowerCase().includes(q)));
          f.elements.template.innerHTML = filtered.map(({ t, i }, idx) => '<option value="' + i + '" ' + (idx === 0 ? 'selected' : '') + '>' + esc(t.name + ' (' + t.outlook + ')') + '</option>').join('');
        }
        dom.querySelector('#opstra-categories').onclick = e => { if (e.target.dataset.outlook) { activeOutlook = e.target.dataset.outlook; filterTemplates(); } };
        f.elements.filter.oninput = filterTemplates;
        f.onsubmit = guard(e => {
          e.preventDefault();
          editAtCursor();
          const tplIdx = +f.elements.template.value;
          change(root.IWSMPaperTemplates.apply(d, s, { index: tplIdx, lots: +f.elements.lots.value, expiry: viewExpiry }));
          close();
        });
      };

      el('btn-get-chain').onclick = () => {
        const x = el('chain-section');
        x.hidden = !x.hidden;
        el('btn-get-chain').setAttribute('aria-expanded', String(!x.hidden));
        if (!x.hidden) x.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };

      // Middle Section controls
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
        if (act === 'toggle') {
          editAtCursor();
          change(P.toggle(d, s, p.id, p.enabled === false));
        } else if (act === 'edit') {
          editLegDialog(p);
        } else if (act === 'reverse') {
          editAtCursor();
          change(P.modify(d, s, p.id, { side: -p.side }));
        } else if (act === 'remove') {
          editAtCursor();
          change(P.remove(d, s, p.id));
        } else if (act === 'risk') {
          if (p.expiry < s.cursor.slice(0, 10)) {
            const at = P.frames(d, s).filter(t => t.slice(0, 10) <= p.expiry && d.records.has([s.symbol, t, p.expiry, p.type, p.type === 'FUT' ? 0 : p.strike].join('|'))).at(-1);
            if (!at) throw Error('Return to an observed quote before expiry to exit.');
            change(P.advance(d, s, at));
          } else {
            riskDialog(p);
          }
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

      el('basis-toggle').onchange = () => {
        basis = el('basis-toggle').checked ? 'future' : 'spot';
        render();
      };
      el('btn-refresh').onclick = guard(() => refreshPayoffAndQuotes());

      // Option Chain interactions & Pagination
      el('chain-body').onclick = guard(e => {
        const b = e.target.closest('[data-quote]');
        if (!b || b.disabled) return;
        ticket(chainRows[+b.dataset.quote], 1);
      });
      for (const [id, side] of [['btn-fut-buy', 1], ['btn-fut-sell', -1]]) {
        el(id).onclick = guard(() => ticket(currentFuture(), side));
      }
      for (const [id, dir] of [['lot-minus', -1], ['lot-plus', 1]]) {
        el(id).onclick = () => { el('chain-lots').value = Math.max(1, Math.min(1000, (+el('chain-lots').value || 1) + dir)); };
      }
      el('chain-page-size').onchange = e => { chainPageSize = e.target.value; chainPage = 1; render(); };
      el('chain-prev').onclick = () => { if (chainPage > 1) { chainPage--; render(); } };
      el('chain-next').onclick = () => { chainPage++; render(); };

      // Left-Edge Floating Quick-Add Drawer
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
        restore(savedStudy) {
          restoredFromStorage = true;
          restore(savedStudy);
        },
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

      return { pause };
    },
  };
})(window);
