/* IWSM Implied Volatility Charts (EOD & Intraday) — Opstra-Parity Synchronized 3-Pane Chart Engine
 * Powered by Apache ECharts 5.5.1 + verified multi-year NSE archives (local FastAPI + static cache).
 * Features:
 *   - EOD IV Charts: Synchronized Spot Candlestick + IV/HV30/HV10/IV-RV Spread + IV Percentile + Range Scrubber
 *   - Intraday IV Charts: 5-min Futures OHLC/Price + 5-min ATM Implied Volatility + Zoom (1D/2D/7D/MAX)
 *   - Searchable Ticker Combobox, From/To DD-MM-YYYY Inputs, Zoom Pills, Clickable Legend Toggles & INFO Modal
 */
(function (root) {
  'use strict';

  const CACHE_VER = '20270102-v2';
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (x, d = 2) => Number.isFinite(x) ? Number(x).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d }) : '—';

  const STATIC_INTRADAY_SYMS = new Set([
    'ADANIGREEN', 'AXISBANK', 'BAJFINANCE', 'BANKNIFTY', 'FINNIFTY',
    'HDFCBANK', 'ICICIBANK', 'IDEA', 'INFY', 'LT', 'MIDCPNIFTY',
    'NIFTY', 'NIFTYNXT50', 'RELIANCE', 'SBIN', 'SENSEX', 'TCS',
  ]);

  let eodCachePromise = null;
  let eodCacheData = null;

  async function loadStaticEodCache() {
    if (eodCacheData) return eodCacheData;
    if (eodCachePromise) return eodCachePromise;
    eodCachePromise = fetch('assets/market-cache/iv-eod-history.json?v=' + CACHE_VER)
      .then(r => (r.ok ? r.json() : null))
      .then(j => { eodCacheData = j; return j; })
      .catch(() => null)
      .finally(() => { eodCachePromise = null; });
    return eodCachePromise;
  }

  function isoToDDMMYYYY(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? `${m[3]}-${m[2]}-${m[1]}` : String(iso || '');
  }

  function parseUserDate(raw) {
    const s = String(raw || '').trim();
    let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (m) return s;
    m = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(s);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    return '';
  }

  function addCalendarDays(iso, delta) {
    const dt = new Date(iso + 'T00:00:00Z');
    dt.setUTCDate(dt.getUTCDate() + delta);
    return dt.toISOString().slice(0, 10);
  }

  function computeSeriesIndicators(rawRows) {
    // rawRows: [{ date, open, high, low, close, iv }]
    const sorted = rawRows.slice().sort((a, b) => a.date.localeCompare(b.date));
    const logRets = [null];
    for (let i = 1; i < sorted.length; i++) {
      const p = sorted[i - 1].close, c = sorted[i].close;
      logRets.push(p > 0 && c > 0 ? Math.log(c / p) : null);
    }
    const rollingHv = (idx, win) => {
      if (idx < win) return null;
      const vals = [];
      for (let j = idx - win + 1; j <= idx; j++) if (logRets[j] !== null) vals.push(logRets[j]);
      if (vals.length < Math.max(4, Math.floor(win * 0.75))) return null;
      const mean = vals.reduce((s, v) => s + v, 0) / vals.length;
      const variance = vals.reduce((s, v) => s + (v - mean) * (v - mean), 0) / Math.max(1, vals.length - 1);
      return Number((Math.sqrt(variance) * Math.sqrt(252) * 100).toFixed(2));
    };
    const rawSpreads = [];
    const hv30s = [], hv10s = [];
    for (let i = 0; i < sorted.length; i++) {
      const h30 = rollingHv(i, 30);
      const h10 = rollingHv(i, 10);
      hv30s.push(h30);
      hv10s.push(h10);
      const iv = sorted[i].iv;
      rawSpreads.push(Number.isFinite(iv) && Number.isFinite(h30) && h30 > 0.1 ? ((iv - h30) / h30) * 100 : null);
    }
    return sorted.map((r, i) => {
      const spSlice = [];
      for (let j = Math.max(0, i - 4); j <= i; j++) if (rawSpreads[j] !== null) spSlice.push(rawSpreads[j]);
      const spread = spSlice.length ? Number((spSlice.reduce((s, v) => s + v, 0) / spSlice.length).toFixed(2)) : null;
      let ivp = null;
      if (Number.isFinite(r.iv)) {
        const hist = [];
        for (let j = Math.max(0, i - 251); j <= i; j++) if (Number.isFinite(sorted[j].iv)) hist.push(sorted[j].iv);
        if (hist.length >= 10) {
          const below = hist.filter(v => v < r.iv).length;
          ivp = Number(((below / hist.length) * 100).toFixed(2));
        }
      }
      return {
        date: r.date,
        open: r.open,
        high: r.high,
        low: r.low,
        close: r.close,
        iv: r.iv,
        hv30: hv30s[i],
        hv10: hv10s[i],
        spread,
        ivp,
      };
    });
  }

  function buildIntraday5mFromDataset(dataset, symbol) {
    const Q = root.IWSMResearch;
    const contracts = dataset?.contracts || [];
    const underlying = dataset?.underlying || [];
    if (!contracts.length) return [];

    // Check if timestamps have genuine sub-day intraday resolution
    const byTsContracts = new Map();
    for (const c of contracts) {
      if (String(c.symbol || '').toUpperCase() !== symbol) continue;
      const ts = c.timestamp || '';
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(ts)) continue;
      let arr = byTsContracts.get(ts);
      if (!arr) { arr = []; byTsContracts.set(ts, arr); }
      arr.push(c);
    }
    const spotByTs = new Map();
    for (const u of underlying) {
      if (u.timestamp && u.close > 0) spotByTs.set(u.timestamp, u.close);
    }

    const sortedTs = [...byTsContracts.keys()].sort();
    const sameDayPairs = sortedTs.some((t, i) => i > 0 && t.slice(0, 10) === sortedTs[i - 1].slice(0, 10));
    if (!sameDayPairs) return [];

    // Aggregate into 5-minute buckets (09:15, 09:20, ...)
    const buckets = new Map();
    for (const ts of sortedTs) {
      const day = ts.slice(0, 10);
      const hh = Number(ts.slice(11, 13));
      const mm = Number(ts.slice(14, 16));
      const bMin = Math.floor(mm / 5) * 5;
      const bKey = `${day} ${String(hh).padStart(2, '0')}:${String(bMin).padStart(2, '0')}`;
      const rows = byTsContracts.get(ts) || [];
      const futs = rows.filter(r => r.type === 'FUT' && r.close > 0).sort((a, b) => a.expiry.localeCompare(b.expiry));
      const futPx = futs[0]?.close || spotByTs.get(ts) || null;
      if (!futPx) continue;

      let bucket = buckets.get(bKey);
      if (!bucket) {
        bucket = { ts: bKey, day, open: futPx, high: futPx, low: futPx, close: futPx, lastRows: rows, lastRawTs: ts, spot: spotByTs.get(ts) || futPx };
        buckets.set(bKey, bucket);
      } else {
        bucket.high = Math.max(bucket.high, futPx);
        bucket.low = Math.min(bucket.low, futPx);
        bucket.close = futPx;
        bucket.lastRows = rows;
        bucket.lastRawTs = ts;
        bucket.spot = spotByTs.get(ts) || futPx;
      }
    }

    const out = [];
    for (const b of buckets.values()) {
      let ivVal = null;
      const opts = b.lastRows.filter(r => r.type !== 'FUT' && r.close > 0 && r.expiry >= b.day);
      if (opts.length && Q) {
        const exps = [...new Set(opts.map(r => r.expiry))].sort();
        const chosenExp = exps.find(e => e > b.day) || exps[0];
        const expOpts = opts.filter(r => r.expiry === chosenExp);
        const strikes = [...new Set(expOpts.map(r => r.strike))];
        if (strikes.length) {
          const atm = strikes.reduce((best, k) => (Math.abs(k - b.close) < Math.abs(best - b.close) ? k : best), strikes[0]);
          const expMs = Date.parse(chosenExp + 'T15:30:00+05:30');
          const curMs = Date.parse(b.lastRawTs + ':00+05:30');
          const days = Math.max(0.05, (expMs - curMs) / 86400000);
          const ce = expOpts.find(r => r.type === 'CE' && r.strike === atm);
          const pe = expOpts.find(r => r.type === 'PE' && r.strike === atm);
          const ivs = [];
          for (const leg of [ce, pe]) {
            if (!leg) continue;
            let solved = Number.isFinite(leg.iv) && leg.iv > 0 ? leg.iv / 100 : Q.impliedVolatility(leg.type, b.close, atm, days, leg.close, 0.065, 0.065);
            if (solved !== null && Number.isFinite(solved) && solved > 0.01 && solved < 2.5) ivs.push(solved * 100);
          }
          if (ivs.length) ivVal = Number((ivs.reduce((s, v) => s + v, 0) / ivs.length).toFixed(2));
        }
      }
      out.push({
        date: b.ts,
        day: b.day,
        open: Number(b.open.toFixed(2)),
        high: Number(b.high.toFixed(2)),
        low: Number(b.low.toFixed(2)),
        close: Number(b.close.toFixed(2)),
        iv: ivVal,
      });
    }
    return out;
  }

  function init() {
    const host = document.getElementById('iv-chart-view');
    if (!host || host.dataset.ivChartMounted) return;
    host.dataset.ivChartMounted = 'true';

    const F = root.IWSMOpstraFeed;

    host.innerHTML = `
      <div class="ivc-root" id="ivc-root">
        <div class="ivc-head">
          <div class="ivc-head-left">
            <button type="button" class="ivc-btn-back" id="ivc-btn-back">← Back</button>
            <h1 class="ivc-title">Implied Volatility Charts</h1>
          </div>
          <button type="button" class="ivc-btn-info" id="ivc-btn-info">INFO</button>
        </div>

        <section class="ivc-card" aria-label="Implied Volatility Chart workspace">
          <div class="ivc-mode-tabs" role="tablist" aria-label="IV chart timeframe mode">
            <button type="button" class="ivc-mode-tab active" data-ivc-mode="eod" role="tab" aria-selected="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M7 14l4-4 3 3 5-6"/></svg>
              EOD IV CHARTS
            </button>
            <button type="button" class="ivc-mode-tab" data-ivc-mode="intraday" role="tab" aria-selected="false">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 15l3-4 3 2 4-5"/></svg>
              INTRA-DAY IV CHARTS
            </button>
          </div>

          <div class="ivc-body">
            <div class="ivc-top-controls">
              <div class="ivc-combo" id="ivc-combo">
                <div class="ivc-combo-wrap">
                  <input type="text" id="ivc-ticker" class="ivc-ticker-input" value="NIFTY" placeholder="Select Ticker (e.g. NIFTY, BANKNIFTY, INFY)" aria-label="Select Ticker" aria-autocomplete="list" aria-expanded="false" autocomplete="off">
                  <button type="button" class="ivc-combo-caret" id="ivc-caret" aria-label="Toggle ticker list" tabindex="-1">▾</button>
                </div>
                <div class="ivc-combo-drop" id="ivc-drop" role="listbox" hidden></div>
              </div>
              <button type="button" class="ivc-btn-refresh" id="ivc-btn-refresh" hidden>↻ REFRESH</button>
            </div>

            <div class="ivc-range-row">
              <div class="ivc-dates-group">
                <span>From:</span>
                <input type="text" id="ivc-from" class="ivc-date-input" placeholder="DD-MM-YYYY" aria-label="From date">
                <span>to:</span>
                <input type="text" id="ivc-to" class="ivc-date-input" placeholder="DD-MM-YYYY" aria-label="To date">
              </div>
              <div class="ivc-zoom-group" id="ivc-zoom-group"></div>
            </div>

            <div class="ivc-notice" id="ivc-notice" role="status" hidden></div>

            <!-- Live Synchronized Crosshair & Series-Toggle Legend Strip -->
            <div class="ivc-legend-bar" id="ivc-legend-bar">
              <div class="ivc-ohlc-readout" id="ivc-ohlc-readout"></div>
              <div class="ivc-legend-items" id="ivc-legend-items"></div>
            </div>

            <div class="ivc-chart-stage" id="ivc-chart-stage"></div>

            <div class="ivc-foot-meta">
              <span id="ivc-source-note">Verified NSE daily derivatives archive &amp; Black-Scholes ATM IV</span>
              <span id="ivc-point-count"></span>
            </div>
          </div>
        </section>

        <div id="ivc-modal-host"></div>
      </div>
    `;

    const el = id => host.querySelector('#ivc-' + id);

    let mode = 'eod'; // 'eod' | 'intraday'
    let symbol = 'NIFTY';
    let returnHash = 'builder-start';
    let zoomKey = '6m';
    let instruments = [];
    let comboOpen = false;
    let comboFilter = '';
    let currentRows = [];
    let currentSource = '';
    let chart = null;
    let infoModal = null;
    let loadSeq = 0;

    // Clickable legend visibility state for EOD middle pane (exact Opstra behavior!)
    const seriesVisible = {
      'Implied Vol.': true,
      'Historical Vol. 30D': true,
      'Historical Vol. 10D': true,
      'IV-RV Spread': true,
    };

    const EOD_ZOOMS = [
      { key: '10d', label: '10 Days', days: 14 },
      { key: '1m', label: '1 Month', days: 31 },
      { key: '6m', label: '6 Months', days: 185 },
      { key: '1y', label: '1 Year', days: 366 },
      { key: 'ytd', label: 'YTD', ytd: true },
      { key: 'max', label: 'MAX', max: true },
    ];
    const INTRADAY_ZOOMS = [
      { key: '1d', label: '1 Day', days: 1 },
      { key: '2d', label: '2 Days', days: 2 },
      { key: '7d', label: '7 Days', days: 7 },
      { key: 'max', label: 'MAX', max: true },
    ];

    function setNotice(text, isError = false) {
      const box = el('notice');
      if (!text) { box.hidden = true; box.textContent = ''; return; }
      box.textContent = text;
      box.className = 'ivc-notice' + (isError ? ' is-error' : '');
      box.hidden = false;
    }

    function renderZoomButtons() {
      const list = mode === 'eod' ? EOD_ZOOMS : INTRADAY_ZOOMS;
      if (zoomKey !== 'custom' && !list.some(z => z.key === zoomKey)) zoomKey = mode === 'eod' ? '6m' : 'max';
      el('zoom-group').innerHTML = '<span>Zoom:</span>' + list.map(z =>
        `<button type="button" class="ivc-zoom-btn${zoomKey === z.key ? ' active' : ''}" data-ivc-zoom="${z.key}">${esc(z.label)}</button>`
      ).join('');
    }

    function renderCombo() {
      const drop = el('drop'), inp = el('ticker');
      if (!comboOpen) { drop.hidden = true; inp.setAttribute('aria-expanded', 'false'); return; }
      const matches = F ? F.searchInstruments(instruments, comboFilter).slice(0, 60) : instruments.slice(0, 60);
      inp.setAttribute('aria-expanded', 'true');
      drop.hidden = false;
      if (!matches.length) {
        drop.innerHTML = `<div style="padding:10px 12px;color:var(--ivc-muted);font-size:0.82rem;">No F&amp;O ticker matches "${esc(comboFilter.trim().toUpperCase())}"</div>`;
        return;
      }
      drop.innerHTML = matches.map(x => {
        const alias = F?.aliasesFor?.(x.symbol)?.[0] || '';
        const tag = x.exchange === 'bse_fo' ? 'BSE' : x.kind === 'index' ? 'INDEX' : 'NSE';
        return `<button type="button" role="option" class="ivc-combo-item${x.symbol === symbol ? ' is-selected' : ''}" data-pick-ticker="${esc(x.symbol)}"><span>${esc(x.symbol)}${alias && alias !== x.symbol ? ' <small>' + esc(alias) + '</small>' : ''}</span><span class="ivc-combo-tag">${tag}</span></button>`;
      }).join('');
    }

    function closeCombo(restore = true) {
      comboOpen = false;
      comboFilter = '';
      if (restore) el('ticker').value = symbol;
      renderCombo();
    }

    function attachIvr(rows) {
      for (let i = 0; i < rows.length; i++) {
        const iv = rows[i].iv;
        if (!Number.isFinite(iv)) { rows[i].ivr = null; continue; }
        let lo = Infinity, hi = -Infinity, cnt = 0;
        for (let j = Math.max(0, i - 251); j <= i; j++) {
          const v = rows[j].iv;
          if (Number.isFinite(v) && v > 0) {
            if (v < lo) lo = v;
            if (v > hi) hi = v;
            cnt++;
          }
        }
        rows[i].ivr = (cnt >= 10 && hi > lo) ? Number((((iv - lo) / (hi - lo)) * 100).toFixed(2)) : null;
      }
      return rows;
    }

    function updateReadout(row) {
      const ohlcEl = el('ohlc-readout');
      const legEl = el('legend-items');
      if (!row) {
        ohlcEl.innerHTML = `<strong>${esc(symbol)}</strong> <span>No points in view</span>`;
        legEl.innerHTML = '';
        return;
      }
      if (mode === 'eod') {
        const isDarkTheme = document.documentElement.dataset.theme === 'dark';
        const ivpColor = isDarkTheme ? '#d8b4fe' : '#7e22ce';
        const ivrColor = isDarkTheme ? '#38bdf8' : '#0369a1';
        ohlcEl.innerHTML = `
          <strong>${esc(symbol)}</strong>
          <span>${esc(isoToDDMMYYYY(row.date))}</span>
          <span>O: <strong>${num(row.open, 2)}</strong></span>
          <span>H: <strong>${num(row.high, 2)}</strong></span>
          <span>L: <strong>${num(row.low, 2)}</strong></span>
          <span>C: <strong>${num(row.close, 2)}</strong></span>
          <span>IVP: <strong style="color:${ivpColor}">${Number.isFinite(row.ivp) ? num(row.ivp, 2) : '—'}</strong></span>
          <span>IVR: <strong style="color:${ivrColor}">${Number.isFinite(row.ivr) ? num(row.ivr, 2) : '—'}</strong></span>
        `;
        const items = [
          { name: 'Implied Vol.', color: '#a855f7', val: row.iv },
          { name: 'Historical Vol. 30D', color: '#22c55e', val: row.hv30 },
          { name: 'Historical Vol. 10D', color: '#f97316', val: row.hv10 },
          { name: 'IV-RV Spread', color: '#ef4444', val: row.spread },
        ];
        legEl.innerHTML = items.map(it => {
          const vis = seriesVisible[it.name] !== false;
          return `<button type="button" class="ivc-legend-toggle${vis ? '' : ' is-hidden'}" data-toggle-series="${esc(it.name)}" title="Click to ${vis ? 'hide' : 'show'} ${esc(it.name)}">
            <span class="ivc-swatch" style="background:${it.color}">${vis ? '' : '×'}</span>
            <span>${esc(it.name)}:</span>
            <strong>${Number.isFinite(it.val) ? num(it.val, 2) : '—'}</strong>
          </button>`;
        }).join('');
      } else {
        ohlcEl.innerHTML = `
          <strong>${esc(symbol)} Futures</strong>
          <span>${esc(row.date)}</span>
          <span>O: <strong>${num(row.open, 2)}</strong></span>
          <span>H: <strong>${num(row.high, 2)}</strong></span>
          <span>L: <strong>${num(row.low, 2)}</strong></span>
          <span>C: <strong>${num(row.close, 2)}</strong></span>
        `;
        legEl.innerHTML = `<span class="ivc-legend-toggle" style="cursor:default">
          <span class="ivc-swatch" style="background:#a855f7"></span>
          <span>Intraday IV (5m):</span>
          <strong>${Number.isFinite(row.iv) ? num(row.iv, 2) : '—'}</strong>
        </span>`;
      }
    }

    function computeZoomIndices(rows, zKey) {
      if (!rows.length) return { startIdx: 0, endIdx: 0 };
      const endIdx = rows.length - 1;
      if (zKey === 'max') return { startIdx: 0, endIdx };

      if (mode === 'eod') {
        const lastIso = rows[endIdx].date;
        let cutIso = '';
        if (zKey === 'ytd') cutIso = lastIso.slice(0, 4) + '-01-01';
        else {
          const z = EOD_ZOOMS.find(x => x.key === zKey);
          cutIso = z?.days ? addCalendarDays(lastIso, -z.days) : '';
        }
        let startIdx = 0;
        if (cutIso) {
          const found = rows.findIndex(r => r.date >= cutIso);
          startIdx = found >= 0 ? found : 0;
        }
        return { startIdx, endIdx };
      } else {
        const uniqueDays = [...new Set(rows.map(r => r.day || r.date.slice(0, 10)))].sort();
        const z = INTRADAY_ZOOMS.find(x => x.key === zKey);
        const keepDays = z?.days || uniqueDays.length;
        const cutDay = uniqueDays[Math.max(0, uniqueDays.length - keepDays)] || '';
        const found = rows.findIndex(r => (r.day || r.date.slice(0, 10)) >= cutDay);
        return { startIdx: found >= 0 ? found : 0, endIdx };
      }
    }

    function syncDateInputsFromRange(startIdx, endIdx) {
      if (!currentRows.length) {
        el('from').value = '';
        el('to').value = '';
        return;
      }
      const sRow = currentRows[Math.max(0, Math.min(currentRows.length - 1, startIdx))];
      const eRow = currentRows[Math.max(0, Math.min(currentRows.length - 1, endIdx))];
      el('from').value = isoToDDMMYYYY((sRow.day || sRow.date).slice(0, 10));
      el('to').value = isoToDDMMYYYY((eRow.day || eRow.date).slice(0, 10));
    }

    function renderChart(customStartIdx = null, customEndIdx = null) {
      const stage = el('chart-stage');
      stage.classList.toggle('is-intraday', mode === 'intraday');

      if (!currentRows.length) {
        if (chart) { chart.dispose(); chart = null; }
        stage.innerHTML = `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:var(--ivc-chart-text);padding:24px;text-align:center;font-size:0.9rem;">No ${mode === 'eod' ? 'EOD' : '5-min Intraday'} IV data available for ${esc(symbol)}.</div>`;
        updateReadout(null);
        syncDateInputsFromRange(0, 0);
        return;
      }

      if (!root.echarts) {
        stage.innerHTML = '<div style="padding:24px;color:var(--ivc-chart-text)">Chart library is loading…</div>';
        return;
      }

      if (chart && chart.getDom() !== stage) {
        chart.dispose();
        chart = null;
      }
      if (!chart) {
        stage.innerHTML = '';
        chart = root.echarts.init(stage);
      }

      const isDark = document.documentElement.dataset.theme === 'dark';
      const bgColor = isDark ? '#111c2b' : '#ffffff';
      const gridLine = isDark ? 'rgba(148,179,210,0.12)' : 'rgba(15,23,42,0.08)';
      const axisText = isDark ? '#cbd5e1' : '#334155';
      const splitBorder = isDark ? '#243a54' : '#cbd5e1';
      const sliderBg = isDark ? '#0b1623' : '#f1f5f9';

      const { startIdx, endIdx } = customStartIdx !== null && customEndIdx !== null
        ? { startIdx: customStartIdx, endIdx: customEndIdx }
        : computeZoomIndices(currentRows, zoomKey);

      syncDateInputsFromRange(startIdx, endIdx);
      updateReadout(currentRows[endIdx]);

      const xLabels = currentRows.map(r => r.date);
      const ohlcData = currentRows.map(r => [r.open, r.close, r.low, r.high]);
      const startPct = currentRows.length > 1 ? (startIdx / (currentRows.length - 1)) * 100 : 0;
      const endPct = currentRows.length > 1 ? (endIdx / (currentRows.length - 1)) * 100 : 100;

      let option;
      if (mode === 'eod') {
        const ivData = currentRows.map(r => r.iv);
        const hv30Data = currentRows.map(r => r.hv30);
        const hv10Data = currentRows.map(r => r.hv10);
        const spreadData = currentRows.map(r => r.spread);
        const ivpData = currentRows.map(r => r.ivp);

        option = {
          backgroundColor: bgColor,
          animation: false,
          axisPointer: {
            link: [{ xAxisIndex: 'all' }],
            lineStyle: { color: '#94a3b8', width: 1, type: 'dashed' },
          },
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'cross' },
            backgroundColor: isDark ? 'rgba(11, 22, 35, 0.94)' : 'rgba(24, 30, 38, 0.94)',
            borderColor: splitBorder,
            textStyle: { color: '#f1f5f9', fontSize: 12 },
            formatter: params => {
              if (!params || !params.length) return '';
              const idx = params[0].dataIndex;
              const r = currentRows[idx];
              if (!r) return '';
              updateReadout(r);
              const lines = [
                `<div style="font-weight:700;margin-bottom:4px">${esc(symbol)} · ${esc(isoToDDMMYYYY(r.date))}</div>`,
                `<div>O: <b>${num(r.open, 2)}</b> &nbsp; H: <b>${num(r.high, 2)}</b> &nbsp; L: <b>${num(r.low, 2)}</b> &nbsp; C: <b>${num(r.close, 2)}</b></div>`,
              ];
              if (seriesVisible['Implied Vol.']) lines.push(`<div style="color:#c084fc">● Implied Vol.: <b>${num(r.iv, 2)}</b></div>`);
              if (seriesVisible['Historical Vol. 30D']) lines.push(`<div style="color:#4ade80">● Historical Vol. 30D: <b>${num(r.hv30, 2)}</b></div>`);
              if (seriesVisible['Historical Vol. 10D']) lines.push(`<div style="color:#fb923c">● Historical Vol. 10D: <b>${num(r.hv10, 2)}</b></div>`);
              if (seriesVisible['IV-RV Spread']) lines.push(`<div style="color:#f87171">● IV-RV Spread: <b>${num(r.spread, 2)}</b></div>`);
              lines.push(`<div style="color:#d8b4fe">● IV Percentile: <b>${num(r.ivp, 2)}</b> &nbsp; IV Rank: <b>${num(r.ivr, 2)}</b></div>`);
              return lines.join('');
            },
          },
          grid: [
            { left: 66, right: 20, top: 18, height: '40%' },
            { left: 66, right: 20, top: '47%', height: '24%' },
            { left: 66, right: 20, top: '76%', height: '13%' },
          ],
          xAxis: [
            { type: 'category', gridIndex: 0, data: xLabels, boundaryGap: true, axisLine: { lineStyle: { color: splitBorder } }, axisLabel: { color: axisText, fontSize: 10.5 }, splitLine: { show: true, lineStyle: { color: gridLine, type: 'dashed' } } },
            { type: 'category', gridIndex: 1, data: xLabels, boundaryGap: true, axisLine: { lineStyle: { color: splitBorder } }, axisLabel: { show: false }, splitLine: { show: true, lineStyle: { color: gridLine, type: 'dashed' } } },
            { type: 'category', gridIndex: 2, data: xLabels, boundaryGap: true, axisLine: { lineStyle: { color: splitBorder } }, axisLabel: { show: false }, splitLine: { show: true, lineStyle: { color: gridLine, type: 'dashed' } } },
          ],
          yAxis: [
            { gridIndex: 0, scale: true, axisLabel: { color: axisText, fontSize: 10.5 }, splitLine: { lineStyle: { color: gridLine, type: 'dashed' } } },
            { gridIndex: 1, scale: true, name: 'IV/HV', nameLocation: 'middle', nameGap: 44, nameTextStyle: { color: axisText, fontWeight: 700, fontSize: 11 }, axisLabel: { color: axisText, fontSize: 10.5 }, splitLine: { lineStyle: { color: gridLine, type: 'dashed' } } },
            { gridIndex: 2, min: 0, max: 100, interval: 50, name: 'IVP', nameLocation: 'middle', nameGap: 44, nameTextStyle: { color: axisText, fontWeight: 700, fontSize: 10.5 }, axisLabel: { color: axisText, fontSize: 10.5 }, splitLine: { lineStyle: { color: gridLine, type: 'dashed' } } },
          ],
          dataZoom: [
            { type: 'inside', xAxisIndex: [0, 1, 2], start: startPct, end: endPct },
            {
              type: 'slider',
              xAxisIndex: [0, 1, 2],
              bottom: 8,
              height: 30,
              start: startPct,
              end: endPct,
              borderColor: splitBorder,
              backgroundColor: sliderBg,
              fillerColor: isDark ? 'rgba(20, 184, 166, 0.25)' : 'rgba(18, 103, 68, 0.2)',
              handleStyle: { color: '#ffffff', borderColor: '#64748b' },
              textStyle: { color: axisText, fontSize: 10.5 },
              dataBackground: {
                lineStyle: { color: '#64748b' },
                areaStyle: { color: 'rgba(148, 163, 184, 0.18)' },
              },
            },
          ],
          series: [
            {
              name: symbol,
              type: 'candlestick',
              xAxisIndex: 0,
              yAxisIndex: 0,
              data: ohlcData,
              itemStyle: {
                color: '#6b94c8',
                color0: '#ef5350',
                borderColor: '#6b94c8',
                borderColor0: '#ef5350',
              },
            },
            {
              name: 'Implied Vol.',
              type: 'line',
              xAxisIndex: 1,
              yAxisIndex: 1,
              showSymbol: false,
              connectNulls: true,
              lineStyle: { width: 1.8, color: '#a855f7' },
              itemStyle: { color: '#a855f7' },
              data: seriesVisible['Implied Vol.'] ? ivData : [],
            },
            {
              name: 'Historical Vol. 30D',
              type: 'line',
              xAxisIndex: 1,
              yAxisIndex: 1,
              showSymbol: false,
              connectNulls: true,
              lineStyle: { width: 1.6, color: '#22c55e' },
              itemStyle: { color: '#22c55e' },
              data: seriesVisible['Historical Vol. 30D'] ? hv30Data : [],
            },
            {
              name: 'Historical Vol. 10D',
              type: 'line',
              xAxisIndex: 1,
              yAxisIndex: 1,
              showSymbol: false,
              connectNulls: true,
              lineStyle: { width: 1.5, color: '#f97316' },
              itemStyle: { color: '#f97316' },
              data: seriesVisible['Historical Vol. 10D'] ? hv10Data : [],
            },
            {
              name: 'IV-RV Spread',
              type: 'line',
              xAxisIndex: 1,
              yAxisIndex: 1,
              showSymbol: false,
              connectNulls: true,
              lineStyle: { width: 1.6, color: '#ef4444' },
              itemStyle: { color: '#ef4444' },
              data: seriesVisible['IV-RV Spread'] ? spreadData : [],
            },
            {
              name: 'IV Percentile',
              type: 'line',
              xAxisIndex: 2,
              yAxisIndex: 2,
              showSymbol: false,
              connectNulls: true,
              lineStyle: { width: 1.7, color: '#a855f7' },
              areaStyle: { color: 'rgba(168, 85, 247, 0.14)' },
              itemStyle: { color: '#a855f7' },
              data: ivpData,
            },
          ],
        };
      } else {
        const ivData = currentRows.map(r => r.iv);
        option = {
          backgroundColor: bgColor,
          animation: false,
          axisPointer: {
            link: [{ xAxisIndex: 'all' }],
            lineStyle: { color: '#94a3b8', width: 1, type: 'dashed' },
          },
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'cross' },
            backgroundColor: isDark ? 'rgba(11, 22, 35, 0.94)' : 'rgba(24, 30, 38, 0.94)',
            borderColor: splitBorder,
            textStyle: { color: '#f1f5f9', fontSize: 12 },
            formatter: params => {
              if (!params || !params.length) return '';
              const r = currentRows[params[0].dataIndex];
              if (!r) return '';
              updateReadout(r);
              return [
                `<div style="font-weight:700;margin-bottom:4px">${esc(symbol)} Futures · ${esc(r.date)}</div>`,
                `<div>O: <b>${num(r.open, 2)}</b> &nbsp; H: <b>${num(r.high, 2)}</b> &nbsp; L: <b>${num(r.low, 2)}</b> &nbsp; C: <b>${num(r.close, 2)}</b></div>`,
                `<div style="color:#c084fc">● Intraday IV (5m): <b>${num(r.iv, 2)}</b></div>`,
              ].join('');
            },
          },
          grid: [
            { left: 66, right: 20, top: 18, height: '48%' },
            { left: 66, right: 20, top: '57%', height: '28%' },
          ],
          xAxis: [
            { type: 'category', gridIndex: 0, data: xLabels, boundaryGap: true, axisLine: { lineStyle: { color: splitBorder } }, axisLabel: { color: axisText, fontSize: 10 }, splitLine: { show: true, lineStyle: { color: gridLine, type: 'dashed' } } },
            { type: 'category', gridIndex: 1, data: xLabels, boundaryGap: true, axisLine: { lineStyle: { color: splitBorder } }, axisLabel: { show: false }, splitLine: { show: true, lineStyle: { color: gridLine, type: 'dashed' } } },
          ],
          yAxis: [
            { gridIndex: 0, scale: true, name: 'Futures', nameLocation: 'middle', nameGap: 48, nameTextStyle: { color: axisText, fontSize: 10.5 }, axisLabel: { color: axisText, fontSize: 10.5 }, splitLine: { lineStyle: { color: gridLine, type: 'dashed' } } },
            { gridIndex: 1, scale: true, name: 'IV (%)', nameLocation: 'middle', nameGap: 44, nameTextStyle: { color: axisText, fontSize: 10.5 }, axisLabel: { color: axisText, fontSize: 10.5 }, splitLine: { lineStyle: { color: gridLine, type: 'dashed' } } },
          ],
          dataZoom: [
            { type: 'inside', xAxisIndex: [0, 1], start: startPct, end: endPct },
            {
              type: 'slider',
              xAxisIndex: [0, 1],
              bottom: 8,
              height: 28,
              start: startPct,
              end: endPct,
              borderColor: splitBorder,
              backgroundColor: sliderBg,
              fillerColor: isDark ? 'rgba(20, 184, 166, 0.25)' : 'rgba(18, 103, 68, 0.2)',
              textStyle: { color: axisText, fontSize: 10 },
            },
          ],
          series: [
            {
              name: symbol + ' Futures',
              type: 'candlestick',
              xAxisIndex: 0,
              yAxisIndex: 0,
              data: ohlcData,
              itemStyle: { color: '#6b94c8', color0: '#ef5350', borderColor: '#6b94c8', borderColor0: '#ef5350' },
            },
            {
              name: 'Intraday IV',
              type: 'line',
              xAxisIndex: 1,
              yAxisIndex: 1,
              showSymbol: false,
              connectNulls: true,
              lineStyle: { width: 2, color: '#a855f7' },
              areaStyle: { color: 'rgba(168, 85, 247, 0.14)' },
              itemStyle: { color: '#a855f7' },
              data: ivData,
            },
          ],
        };
      }

      chart.setOption(option, true);
      chart.off('datazoom');
      chart.on('datazoom', () => {
        if (!currentRows.length) return;
        const opt = chart.getOption();
        const dz = opt?.dataZoom?.[0];
        if (!dz) return;
        const sIdx = Math.round(((dz.start ?? 0) / 100) * (currentRows.length - 1));
        const eIdx = Math.round(((dz.end ?? 100) / 100) * (currentRows.length - 1));
        syncDateInputsFromRange(sIdx, eIdx);
        updateReadout(currentRows[Math.max(0, Math.min(currentRows.length - 1, eIdx))]);
      });
      setTimeout(() => { try { chart?.resize(); } catch {} }, 40);
    }

    async function fetchEodRows(sym) {
      // 1. Try local FastAPI multi-year EOD IV endpoint first when connected
      if (F?.tryBackendJson) {
        const live = await F.tryBackendJson('/api/aliceblue/iv-chart?mode=eod&symbol=' + encodeURIComponent(sym));
        if (Array.isArray(live?.rows) && live.rows.length >= 2) {
          return {
            rows: live.rows.map(r => ({
              date: r[0], open: r[1], high: r[2], low: r[3], close: r[4],
              iv: r[5], hv30: r[6], hv10: r[7], spread: r[8], ivp: r[9],
            })),
            source: live.source || 'Local NSE Derivatives Archive (EOD)',
          };
        }
      }

      // 2. Try bundled multi-year static cache (iv-eod-history.json)
      const cache = await loadStaticEodCache();
      if (cache?.symbols?.[sym]?.length >= 2) {
        return {
          rows: cache.symbols[sym].map(r => ({
            date: r[0], open: r[1], high: r[2], low: r[3], close: r[4],
            iv: r[5], hv30: r[6], hv10: r[7], spread: r[8], ivp: r[9],
          })),
          source: sym === 'SENSEX'
            ? 'Verified NSE/BSE Daily Derivatives Archive (SENSEX)'
            : (cache.source || 'Verified NSE/BSE Daily Derivatives Archive (Multi-Year EOD)'),
        };
      }

      // 3. Fallback: derive from universal 227-stock static bundle via IWSMOpstraFeed
      if (F) {
        const snap = await F.loadSymbolSnapshot(sym, sym === 'SENSEX' ? 'bse_fo' : 'nse_fo');
        const ivMap = new Map((snap?.ivHistory || []).map(p => [p.date, p.iv]));
        const raw = (snap?.priceHistory || []).map(p => ({
          date: p.date,
          open: p.spot || p.close,
          high: p.spot || p.close,
          low: p.spot || p.close,
          close: p.spot || p.close,
          iv: ivMap.has(p.date) ? ivMap.get(p.date) : null,
        }));
        if (raw.length >= 2) {
          return {
            rows: computeSeriesIndicators(raw),
            source: 'Verified NSE 227-Stock Archive Snapshot (' + raw.length + ' sessions)',
          };
        }
      }
      return { rows: [], source: '' };
    }

    async function fetchIntradayRows(sym) {
      // 1. Try local FastAPI 5-min Intraday IV endpoint first
      if (F?.tryBackendJson) {
        const live = await F.tryBackendJson('/api/aliceblue/iv-chart?mode=intraday&symbol=' + encodeURIComponent(sym));
        if (Array.isArray(live?.rows) && live.rows.length >= 2) {
          return {
            rows: live.rows.map(r => ({
              date: r[0], day: String(r[0]).slice(0, 10),
              open: r[1], high: r[2], low: r[3], close: r[4], iv: r[5],
            })),
            source: live.source || 'Verified 5-Min Intraday Futures & ATM IV',
          };
        }
      }

      // 2. Fallback: static cached intraday replay JSON for the 17 tracked liquid symbols
      if (STATIC_INTRADAY_SYMS.has(sym)) {
        const files = sym === 'NIFTY' ? ['replay-NIFTY.json', 'replay-NIFTY-17NOV26.json'] : [`replay-${sym}.json`];
        for (const fn of files) {
          try {
            const r = await fetch('assets/market-cache/' + fn + '?v=' + CACHE_VER);
            if (!r.ok) continue;
            const j = await r.json();
            const built = buildIntraday5mFromDataset(j.dataset || j, sym);
            if (built.length >= 2) {
              return { rows: built, source: 'Verified 5-Min Intraday Futures & ATM IV Cache (' + sym + ')' };
            }
          } catch {}
        }
      }
      return { rows: [], source: '' };
    }

    async function loadData(forceNotice = false) {
      const seq = ++loadSeq;
      if (!/^[A-Z0-9&._-]{1,40}$/.test(symbol)) {
        currentRows = [];
        setNotice(`Invalid ticker symbol "${symbol}". Select a listed NSE/BSE F&O underlying.`, true);
        el('source-note').textContent = 'Verified NSE/BSE Derivatives Archive';
        el('point-count').textContent = '';
        renderChart();
        return;
      }
      setNotice('Loading ' + symbol + (mode === 'eod' ? ' EOD' : ' 5-min Intraday') + ' IV chart…');
      el('btn-refresh').hidden = mode !== 'intraday';
      host.querySelectorAll('.ivc-mode-tab').forEach(b => {
        const act = b.dataset.ivcMode === mode;
        b.classList.toggle('active', act);
        b.setAttribute('aria-selected', String(act));
      });
      renderZoomButtons();

      try {
        const res = mode === 'eod' ? await fetchEodRows(symbol) : await fetchIntradayRows(symbol);
        if (seq !== loadSeq) return;
        currentRows = mode === 'eod' ? attachIvr(res.rows || []) : (res.rows || []);
        currentSource = res.source || '';
        if (!currentRows.length) {
          setNotice(
            mode === 'intraday'
              ? `Intraday 5-min IV data is currently available for liquid tracked symbols (NIFTY, BANKNIFTY, SENSEX, RELIANCE, INFY, HDFCBANK, TCS, etc.). Switch to EOD IV Charts or select another ticker.`
              : `No verified EOD IV observations found for ${symbol}. Try another F&O ticker.`,
            true
          );
        } else {
          setNotice('');
        }
        el('source-note').textContent = currentSource || 'Verified NSE Derivatives Archive';
        el('point-count').textContent = currentRows.length
          ? `${currentRows.length.toLocaleString('en-US')} ${mode === 'eod' ? 'trading days' : '5-min bars'} (${isoToDDMMYYYY((currentRows[0].day || currentRows[0].date).slice(0, 10))} – ${isoToDDMMYYYY((currentRows.at(-1).day || currentRows.at(-1).date).slice(0, 10))})`
          : '';
        renderChart();
      } catch (err) {
        if (seq !== loadSeq) return;
        currentRows = [];
        setNotice('Could not load IV chart data for ' + symbol + ': ' + (err.message || String(err)), true);
        renderChart();
      }
    }

    function openInfoModal() {
      if (infoModal) { try { infoModal.close(); } catch {} infoModal.remove(); infoModal = null; }
      infoModal = document.createElement('dialog');
      infoModal.className = 'ivc-dialog';
      infoModal.innerHTML = `
        <header>
          <h2>Implied Volatility Charts — Information</h2>
          <button type="button" class="ivc-dialog-x" aria-label="Close information">×</button>
        </header>
        <div class="ivc-dialog-body">
          <h3>Information on Implied Volatility Charts — EOD</h3>
          <ul>
            <li><strong>Implied Volatility (IV)</strong> is the expected annualized volatility in the underlying's future price implied by its listed option prices (solved analytically via Black-Scholes on ATM options).</li>
            <li>EOD IV Charts are end-of-day series updated after market close from verified NSE derivatives data.</li>
            <li>Alongside Implied Volatility, you can inspect <strong>10-day</strong> and <strong>30-day Historical Volatility</strong> (annualized close-to-close realized volatility) of the underlying.</li>
            <li><strong>IV-RV Spread</strong> measures the relative premium of Implied Volatility over 30-day Realized Volatility using <code>(IV − RV30) / RV30 × 100</code>, smoothed as a <strong>5-day moving average</strong>.</li>
            <li>Click any legend item (<code>Implied Vol.</code>, <code>Historical Vol. 30D</code>, <code>Historical Vol. 10D</code>, <code>IV-RV Spread</code>) to toggle that curve on or off.</li>
            <li>The bottom pane plots <strong>IV Percentile (IVP)</strong> — the percentage of trading days over the trailing 1 year (252 sessions) on which IV was lower than the current IV.</li>
            <li><strong>IV Rank (IVR)</strong> in the readout bar compares current IV against its trailing 52-week high–low range: <code>(IV − Low52W) / (High52W − Low52W) × 100</code>.</li>
            <li>The top candlestick pane displays the underlying <strong>Spot</strong> OHLC price series.</li>
          </ul>
          <h3>Information on Intraday Implied Volatility Charts</h3>
          <ul>
            <li>Intraday IV Charts plot <strong>5-minute</strong> ATM Implied Volatility observations across the trading session.</li>
            <li>The top pane plots the corresponding 5-minute <strong>Futures</strong> price series for the underlying.</li>
          </ul>
        </div>
        <div class="ivc-dialog-foot">
          <button type="button" class="ivc-btn-close">CLOSE</button>
        </div>
      `;
      el('modal-host').append(infoModal);
      const dismiss = () => { if (infoModal) { try { infoModal.close(); } catch {} infoModal.remove(); infoModal = null; } };
      infoModal.querySelector('.ivc-dialog-x').onclick = dismiss;
      infoModal.querySelector('.ivc-btn-close').onclick = dismiss;
      infoModal.addEventListener('cancel', dismiss);
      infoModal.showModal();
    }

    function applyManualDateRange(explicit = false) {
      if (!currentRows.length) return;
      const fromIso = parseUserDate(el('from').value);
      const toIso = parseUserDate(el('to').value);
      if (!fromIso || !toIso) {
        if (explicit) setNotice('Enter valid DD-MM-YYYY From and To dates.', true);
        renderChart();
        return;
      }
      if (fromIso > toIso) {
        setNotice('From date (' + isoToDDMMYYYY(fromIso) + ') must be on or before To date (' + isoToDDMMYYYY(toIso) + ').', true);
        if (explicit) renderChart();
        return;
      }
      const firstAvail = (currentRows[0].day || currentRows[0].date).slice(0, 10);
      const lastAvail = (currentRows.at(-1).day || currentRows.at(-1).date).slice(0, 10);
      if (toIso < firstAvail || fromIso > lastAvail) {
        setNotice('Selected date range is outside available history for ' + symbol + ' (' + isoToDDMMYYYY(firstAvail) + ' – ' + isoToDDMMYYYY(lastAvail) + ').', true);
        return;
      }
      const sIdx = currentRows.findIndex(r => (r.day || r.date).slice(0, 10) >= fromIso);
      let eIdx = currentRows.length - 1;
      for (let i = currentRows.length - 1; i >= 0; i--) {
        if ((currentRows[i].day || currentRows[i].date).slice(0, 10) <= toIso) { eIdx = i; break; }
      }
      if (sIdx >= 0 && eIdx >= sIdx) {
        setNotice('');
        zoomKey = 'custom';
        renderZoomButtons();
        renderChart(sIdx, eIdx);
      } else {
        setNotice('Selected date range is outside available history for ' + symbol + '.', true);
      }
    }

    // === Event Listeners ===
    el('btn-back').onclick = () => {
      const target = returnHash || (document.getElementById('builder-start') ? 'builder-start' : 'opstra-portfolio');
      if (document.getElementById(target)) {
        root.location.hash = '#' + target;
      } else if (target === 'market-heatmap' || target === 'opstra-portfolio') {
        root.location.href = 'market-analysis.html#' + target;
      } else {
        root.location.href = 'strategy-builder.html#' + target;
      }
    };
    el('btn-info').onclick = openInfoModal;

    host.querySelectorAll('.ivc-mode-tab').forEach(b => {
      b.onclick = () => {
        if (mode === b.dataset.ivcMode) return;
        mode = b.dataset.ivcMode;
        zoomKey = mode === 'eod' ? '6m' : 'max';
        loadData();
      };
    });

    el('btn-refresh').onclick = () => loadData(true);

    el('zoom-group').onclick = e => {
      const btn = e.target.closest('[data-ivc-zoom]');
      if (!btn) return;
      zoomKey = btn.dataset.ivcZoom;
      renderZoomButtons();
      renderChart();
    };

    for (const id of ['from', 'to']) {
      el(id).addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); applyManualDateRange(true); }
      });
      el(id).addEventListener('change', () => applyManualDateRange(false));
    }

    el('legend-items').onclick = e => {
      const btn = e.target.closest('[data-toggle-series]');
      if (!btn || mode !== 'eod') return;
      const name = btn.dataset.toggleSeries;
      seriesVisible[name] = !(seriesVisible[name] !== false);
      renderChart();
    };

    // Ticker Combobox
    const tickInp = el('ticker');
    tickInp.addEventListener('focus', () => { comboOpen = true; comboFilter = ''; tickInp.select(); renderCombo(); });
    tickInp.addEventListener('input', e => { comboOpen = true; comboFilter = e.target.value || ''; renderCombo(); });
    tickInp.addEventListener('keydown', e => {
      if (e.key === 'Escape') { closeCombo(true); tickInp.blur(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        const q = (tickInp.value || '').trim();
        if (!q) { closeCombo(true); return; }
        const matches = F ? F.searchInstruments(instruments, q) : [];
        const picked = matches[0]?.symbol || q.toUpperCase();
        closeCombo(false);
        symbol = picked;
        tickInp.value = picked;
        tickInp.blur();
        if (/^#iv-chart/i.test(root.location.hash || '')) {
          root.history?.replaceState?.(null, '', '#iv-chart/' + encodeURIComponent(symbol));
        }
        loadData();
      }
    });
    el('caret').onclick = () => {
      if (comboOpen) closeCombo(true);
      else { comboOpen = true; comboFilter = ''; tickInp.focus(); renderCombo(); }
    };
    el('drop').onclick = e => {
      const btn = e.target.closest('[data-pick-ticker]');
      if (!btn) return;
      symbol = btn.dataset.pickTicker;
      closeCombo(false);
      tickInp.value = symbol;
      if (/^#iv-chart/i.test(root.location.hash || '')) {
        root.history?.replaceState?.(null, '', '#iv-chart/' + encodeURIComponent(symbol));
      }
      loadData();
    };
    document.addEventListener('click', e => {
      if (comboOpen && !el('combo')?.contains(e.target)) closeCombo(true);
    });

    // Re-theme & resize cleanly
    const obs = new MutationObserver(() => {
      if (!host.hidden && currentRows.length) renderChart();
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    root.addEventListener('resize', () => { if (chart && !host.hidden) chart.resize(); });

    async function ensureInstruments() {
      if (!instruments.length && F?.loadInstruments) {
        instruments = await F.loadInstruments();
      }
    }

    async function open(sym = 'NIFTY', fromSection = 'builder-start', targetMode = 'eod') {
      symbol = String(sym || 'NIFTY').trim().toUpperCase();
      returnHash = fromSection || 'builder-start';
      mode = targetMode === 'intraday' ? 'intraday' : 'eod';
      zoomKey = mode === 'eod' ? '6m' : 'max';
      el('ticker').value = symbol;
      el('btn-back').textContent = returnHash === 'options-simulator'
        ? '← Back to Simulator'
        : returnHash === 'market-heatmap'
          ? '← Back to Heatmap'
          : '← Back to Builder';
      await ensureInstruments();
      root.location.hash = '#iv-chart/' + encodeURIComponent(symbol);
      await loadData();
      setTimeout(() => { try { chart?.resize(); } catch {} }, 80);
    }

    // Handle direct deep links like #iv-chart/NIFTY or #iv-chart/INFY
    function syncFromHash() {
      const h = String(root.location.hash || '');
      const m = /^#iv-chart(?:\/([^/?#]+))?/i.exec(h);
      if (!m) return;
      let hashSym = symbol;
      if (m[1]) {
        try {
          hashSym = decodeURIComponent(m[1]).trim().toUpperCase() || symbol;
        } catch {
          hashSym = m[1].trim().toUpperCase() || symbol;
        }
      }
      const changed = Boolean(hashSym && hashSym !== symbol);
      if (changed) {
        symbol = hashSym;
        el('ticker').value = symbol;
      }
      ensureInstruments().then(() => {
        if (!currentRows.length || changed) loadData();
        else setTimeout(() => { try { chart?.resize(); } catch {} }, 60);
      });
    }
    root.addEventListener('hashchange', syncFromHash);

    root.IWSMIvChart = {
      open,
      loadStaticEodCache,
      getLatestIvp: async sym => {
        const cache = await loadStaticEodCache();
        const arr = cache?.symbols?.[String(sym || '').toUpperCase()];
        if (!arr?.length) return null;
        for (let i = arr.length - 1; i >= 0; i--) {
          if (Number.isFinite(arr[i][9])) return arr[i][9];
        }
        return null;
      },
      getEodOhlc: async sym => {
        const cache = await loadStaticEodCache();
        const arr = cache?.symbols?.[String(sym || '').toUpperCase()];
        if (!arr?.length) return null;
        return arr.map(r => ({ date: r[0], open: r[1], high: r[2], low: r[3], close: r[4], iv: r[5], ivp: r[9] }));
      },
    };

    if (/^#iv-chart/i.test(root.location.hash || '')) syncFromHash();
  }

  root.OpstraIvChartInit = init;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
