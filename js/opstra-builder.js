/* IWSM Opstra-Parity Options Strategy Builder
 * Exact Opstra Builder workflow, 38 strategy cards, 11-column Option Chain with B/S speed-dial,
 * 8 summary metrics, 4 analysis tabs (Payoff Chart + What-If Sliders, Futures Chart, Greeks, P&L),
 * interactive Pay-off Date calendar, Notes rich editor, Edit Position modal & Save to Portfolio.
 * Powered by verified NSE/BSE quotes via IWSMOpstraFeed and styled in IWSM Light & Dark theme.
 */
(function (root) {
  'use strict';

  const E = root.IWSMStrategy;
  const F = root.IWSMOpstraFeed;
  const Store = root.IWSMOpstraPortfolioStore;
  const R = root.IWSMStrategyRecords;

  if (!E || !F || !Store) return;

  const MONTH_NAMES_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MONTH_NAMES_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // Exact 38 Opstra Builder strategy names & order across the 3 categories
  const REF_NAMES = {
    'Iron Condor (Credit)': 'Short Iron Condor',
    'Iron Condor (Debit)': 'Long Iron Condor',
    'Iron Butterfly (Credit)': 'Short Iron Fly',
    'Iron Butterfly (Debit)': 'Long Iron Fly',
  };
  const REF_ORDER = {
    Bullish: ['Long Future', 'Long Call', 'Short Put', 'Bull Call Spread', 'Bull Put Spread', 'Call Ratio Back Spread', 'Long Synthetic', 'Range Forward', 'Bullish Butterfly', 'Bullish Condor'],
    Bearish: ['Short Future', 'Short Call', 'Long Put', 'Bear Call Spread', 'Bear Put Spread', 'Put Ratio Back Spread', 'Short Synthetic', 'Risk Reversal', 'Bearish Butterfly', 'Bearish Condor'],
    Neutral: ['Long Straddle', 'Short Straddle', 'Long Strangle', 'Short Strangle', 'Jade Lizard', 'Reverse Jade Lizard', 'Call Ratio Spread', 'Put Ratio Spread', 'Batman Strategy', 'Long Iron Fly', 'Short Iron Fly', 'Double Fly', 'Long Iron Condor', 'Short Iron Condor', 'Double Condor', 'Call Calendar', 'Put Calendar', 'Diagonal Calendar', 'Call Butterfly', 'Put Butterfly'],
  };

  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const numUs = (x, d = 2) => Number.isFinite(x) ? Number(x).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d }) : '—';
  const numFixed = (x, d = 2) => Number.isFinite(x) ? Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
  const trimZero = (x, d = 2) => Number.isFinite(x) ? Number(Number(x).toFixed(d)).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d }) : '-';
  const moneySigned = (x, d = 0) => {
    if (x === Infinity || x === -Infinity) return '₹ Undefined';
    if (!Number.isFinite(x)) return '—';
    if (Math.abs(x) < 0.005) return '₹ 0';
    return '₹ ' + (x > 0 ? '+' : '-') + Number(Math.abs(x).toFixed(d)).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
  };
  const displayTplName = t => REF_NAMES[t.name] || t.name;

  function uid(prefix = 'leg') {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function addDaysIso(iso, n) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return F.todayIST();
    const dt = new Date(iso + 'T00:00:00Z');
    if (Number.isNaN(dt.getTime())) return F.todayIST();
    dt.setUTCDate(dt.getUTCDate() + (Number(n) || 0));
    return dt.toISOString().slice(0, 10);
  }

  function sanitizeNotesHtml(rawHtml) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(String(rawHtml || ''), 'text/html');
    const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'BR', 'P', 'DIV', 'H2', 'H3', 'UL', 'OL', 'LI', 'HR']);
    const DROP_SUBTREE = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE', 'NOSCRIPT', 'LINK', 'META', 'BASE', 'IMG', 'VIDEO', 'AUDIO', 'SOURCE']);
    function cleanNode(node) {
      if (node.nodeType === 3) return document.createTextNode(node.nodeValue || '');
      if (node.nodeType !== 1) return document.createDocumentFragment();
      const tag = node.tagName.toUpperCase();
      if (DROP_SUBTREE.has(tag)) {
        return document.createDocumentFragment();
      }
      if (!ALLOWED.has(tag)) {
        const frag = document.createDocumentFragment();
        for (const ch of [...node.childNodes]) frag.appendChild(cleanNode(ch));
        return frag;
      }
      const elOut = document.createElement(tag.toLowerCase());
      for (const ch of [...node.childNodes]) elOut.appendChild(cleanNode(ch));
      return elOut;
    }
    const out = document.createElement('div');
    if (doc.body) {
      for (const ch of [...doc.body.childNodes]) out.appendChild(cleanNode(ch));
    }
    return out.innerHTML.trim();
  }

  // Exact mini payoff SVG for strategy cards (supports Calendar/Diagonal spreads!)
  function buildStrategyCardSvg(tpl) {
    const spot = 100, step = 4;
    const legs = tpl.legs.map(tuple => {
      const [side, type, offset = 0, lots = 1, extra = 0] = tuple;
      const strike = type === 'FUT' ? spot : spot + offset * step;
      const days = 14 + extra;
      return {
        side, type, lots, strike, extra,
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
          : (l.extra > 0 ? E.price(l.type, px, l.strike, l.extra, 0.22, 0.06, 0) : Math.max(0, l.type === 'CE' ? px - l.strike : l.strike - px));
        yVal += l.side * l.lots * (val - l.premium);
      }
      pts.push({ px, yVal });
    }
    const yVals = pts.map(p => p.yVal).filter(Number.isFinite);
    const rawMin = Math.min(0, ...yVals), rawMax = Math.max(0, ...yVals);
    const padY = Math.max(0.5, (rawMax - rawMin) * 0.14);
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
        const pSeg = `M${p1.x.toFixed(1)},${y0.toFixed(1)}L${p1.x.toFixed(1)},${p1.y.toFixed(1)}L${p2.x.toFixed(1)},${p2.y.toFixed(1)}L${p2.x.toFixed(1)},${y0.toFixed(1)}Z`;
        const lSeg = `M${p1.x.toFixed(1)},${p1.y.toFixed(1)}L${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
        if (cls === 'g') { gainPoly += pSeg; gainLine += lSeg; } else { lossPoly += pSeg; lossLine += lSeg; }
      };
      if (a.v * b.v < 0) {
        const t = -a.v / (b.v - a.v);
        const mid = { x: a.x + (b.x - a.x) * t, y: y0, v: 0 };
        addSeg(a, mid, a.v >= 0 ? 'g' : 'l');
        addSeg(mid, b, b.v >= 0 ? 'g' : 'l');
      } else addSeg(a, b, (a.v + b.v) >= 0 ? 'g' : 'l');
    }
    return `<svg viewBox="0 0 ${W} ${H}" class="ob-tpl-svg" aria-hidden="true">
      <path d="${gainPoly}" fill="var(--ob-gain)" fill-opacity="0.22"/>
      <path d="${lossPoly}" fill="var(--ob-loss)" fill-opacity="0.22"/>
      <line x1="${pad}" y1="${y0.toFixed(1)}" x2="${W - pad}" y2="${y0.toFixed(1)}" stroke="var(--ob-border)" stroke-width="1"/>
      <path d="${gainLine}" fill="none" stroke="var(--ob-gain)" stroke-width="1.9" stroke-linecap="round"/>
      <path d="${lossLine}" fill="none" stroke="var(--ob-loss)" stroke-width="1.9" stroke-linecap="round"/>
    </svg>`;
  }

  function init() {
    const host = document.getElementById('builder-start');
    if (!host || host.dataset.opstraBuilderMounted) return;
    host.dataset.opstraBuilderMounted = 'true';

    // Keep global theme toggle functional (header #theme button) without double-binding strategy-simple.js
    const themeBtn = document.getElementById('theme');
    if (themeBtn && !themeBtn.dataset.iwsmThemeBound) {
      themeBtn.dataset.iwsmThemeBound = '1';
      function applyTheme(mode) {
        document.documentElement.dataset.theme = mode;
        themeBtn.textContent = mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
        try { root.localStorage.setItem('iwsm_theme', mode); } catch {}
      }
      try {
        applyTheme(root.localStorage.getItem('iwsm_theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
      } catch { applyTheme('light'); }
      themeBtn.addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
    }

    host.className = 'ob-shell';
    host.innerHTML = `
      <div id="ob-root">
        <div class="ob-snackbar" id="ob-snackbar" role="status" aria-live="polite" hidden></div>

        <!-- Card 1: Underlying Combobox, 7 Info Pills & Interactive Pay-off Date Calendar -->
        <section class="ob-card ob-top-card" aria-label="Underlying summary and pay-off date">
          <div class="ob-top-row">
            <div class="ob-combobox" id="ob-combobox">
              <div class="ob-combo-input-wrap">
                <input type="text" id="ob-symbol-search" class="ob-symbol-input" value="NIFTY" placeholder="Search index or stock (e.g. NIFTY, Infosys, RELIANCE)" aria-label="Select Index/Stock" aria-autocomplete="list" aria-controls="ob-search-matches" aria-expanded="false" autocomplete="off">
                <button type="button" class="ob-combo-caret" id="ob-symbol-caret" aria-label="Toggle instrument list" tabindex="-1">▾</button>
              </div>
              <div id="ob-search-matches" class="ob-combo-dropdown" role="listbox" aria-label="F&amp;O instruments" hidden></div>
              <span class="ob-helper">Select Index/Stock</span>
            </div>
          </div>

          <div class="ob-meta-row">
            <div class="ob-pills-wrap" aria-label="Underlying quote chips">
              <span class="ob-pill ob-pill-spot">Spot Price: <strong id="ob-val-spot">—</strong></span>
              <span class="ob-pill ob-pill-fut">Futures Price: <strong id="ob-val-fut">—</strong></span>
              <span class="ob-pill ob-pill-lot">Lot Size: <strong id="ob-val-lot">—</strong></span>
              <span class="ob-pill ob-pill-iv">IV: <strong id="ob-val-iv">—</strong></span>
              <span class="ob-pill ob-pill-ivp">IV Percentile: <strong id="ob-val-ivp">—</strong></span>
              <button type="button" class="ob-pill-btn" id="ob-btn-iv-chart">NIFTY IV Chart</button>
              <span class="ob-pill ob-pill-dte">DTE: <strong id="ob-val-dte">0</strong></span>
            </div>

            <div class="ob-date-field" id="ob-payoff-date-wrap">
              <span class="ob-date-label">Date</span>
              <input type="text" id="ob-payoff-date" class="ob-date-input" placeholder="DD-MM-YYYY" aria-label="Select Pay-off Date" aria-haspopup="dialog" aria-expanded="false" autocomplete="off">
              <div class="ob-cal-popover" id="ob-payoff-cal" role="dialog" aria-label="Pay-off Date Calendar" hidden></div>
              <span class="ob-helper">Select Pay-off Date</span>
            </div>
          </div>
        </section>

        <!-- Card 2: Predefined Strategy Cards (BULLISH / BEARISH / NON-DIRECTIONAL) + Manual Segment Entry -->
        <section class="ob-card ob-entry-card" aria-label="Strategy templates and position entry">
          <div class="ob-strat-panel">
            <div class="ob-strat-cats" id="ob-outlooks" role="tablist" aria-label="Strategy outlook">
              <button type="button" class="ob-cat-btn ob-cat-bull active" data-outlook="Bullish" role="tab" aria-selected="true">BULLISH</button>
              <button type="button" class="ob-cat-btn ob-cat-bear" data-outlook="Bearish" role="tab" aria-selected="false">BEARISH</button>
              <button type="button" class="ob-cat-btn ob-cat-neutral" data-outlook="Neutral" role="tab" aria-selected="false">NON-DIRECTIONAL</button>
            </div>
            <div class="ob-strat-cards" id="ob-templates"></div>
          </div>

          <form class="ob-manual-form" id="ob-manual-form">
            <div class="ob-manual-row1">
              <div class="ob-field">
                <select id="ob-segment" aria-label="Select Segment">
                  <option value="Futures">Futures</option>
                  <option value="Options" selected>Options</option>
                </select>
                <span class="ob-helper">Select Segment</span>
              </div>
              <div class="ob-field">
                <select id="ob-expiry" aria-label="Select Expiry"><option value="">Loading…</option></select>
                <span class="ob-helper">Select Expiry</span>
              </div>
              <div class="ob-field" id="ob-strike-wrap">
                <select id="ob-strike" aria-label="Select Option Strike"></select>
                <span class="ob-helper">Select Option Strike</span>
              </div>
              <div class="ob-field" id="ob-opttype-wrap">
                <select id="ob-opttype" aria-label="Select Option Type">
                  <option value="CE">CE</option>
                  <option value="PE">PE</option>
                </select>
                <span class="ob-helper">Select Option Type</span>
              </div>
            </div>

            <div class="ob-manual-row2">
              <div class="ob-radios" role="radiogroup" aria-label="Position side">
                <label class="ob-radio"><input type="radio" name="ob-side" value="1" checked><span>Buy</span></label>
                <label class="ob-radio"><input type="radio" name="ob-side" value="-1"><span>Sell</span></label>
              </div>
              <div class="ob-qty-wrap">
                <span class="ob-qty-lbl">Lot Qty.</span>
                <div class="ob-stepper">
                  <button type="button" id="ob-qty-minus" aria-label="Decrease lots">−</button>
                  <input type="number" id="ob-qty" value="1" min="1" max="20000" aria-label="Lot quantity">
                  <button type="button" id="ob-qty-plus" aria-label="Increase lots">+</button>
                </div>
              </div>
              <div class="ob-quote-chips">
                <button type="button" class="ob-quote-chip ob-quote-btn" id="ob-chip-price-wrap" title="Click to set custom entry price"><span id="ob-chip-price-lbl">Option Price:</span> <strong id="ob-chip-price">—</strong></button>
                <button type="button" class="ob-quote-chip ob-quote-btn" id="ob-chip-iv-wrap" title="Click to set custom IV">Option IV: <strong id="ob-chip-iv">—</strong></button>
              </div>
              <button type="submit" class="ob-btn-add" id="ob-btn-add">ADD POSITION</button>
            </div>
          </form>
        </section>

        <!-- Card 3: Collapsible Option Chain Accordion (Exact 11 Opstra Columns + B/S Speed-Dial) -->
        <section class="ob-card ob-chain-card" aria-label="Option Chain">
          <button type="button" class="ob-chain-toggle" id="ob-chain-toggle" aria-expanded="false" aria-controls="ob-chain-body-wrap">
            <span>Option Chain <small id="ob-chain-stamp" style="margin-left:8px;font-weight:600;font-size:0.74rem;opacity:0.8;font-variant-numeric:tabular-nums;"></small></span>
            <span class="ob-chain-chevron" aria-hidden="true">⌄</span>
          </button>
          <div class="ob-chain-body-wrap" id="ob-chain-body-wrap" hidden>
            <div class="ob-chain-toolbar">
              <div class="ob-chain-expiries" id="ob-chain-expiries" role="tablist" aria-label="Option chain expiries"></div>
              <div class="ob-chain-range-btns" role="group" aria-label="Strike range">
                <button type="button" class="ob-range-btn active" data-range="near">NEAR STRIKES</button>
                <button type="button" class="ob-range-btn" data-range="all">ALL STRIKES</button>
              </div>
            </div>
            <div class="ob-chain-scroll" id="ob-chain-scroll">
              <table class="ob-chain-table" aria-label="Live option chain">
                <thead>
                  <tr>
                    <th scope="col">ITM Prob.</th>
                    <th scope="col">CallIV</th>
                    <th scope="col">CallDelta</th>
                    <th scope="col">CallOI</th>
                    <th scope="col">CallLTP</th>
                    <th scope="col" class="ob-th-strike">StrikePrice</th>
                    <th scope="col">PutLTP</th>
                    <th scope="col">PutOI</th>
                    <th scope="col">PutDelta</th>
                    <th scope="col">PutIV</th>
                    <th scope="col">ITM Prob.</th>
                  </tr>
                </thead>
                <tbody id="ob-chain-tbody"></tbody>
              </table>
            </div>
            <div class="ob-chain-foot">
              <span id="ob-chain-count">0 strikes</span>
              <span class="ob-chain-hint">Hover or click CallLTP / PutLTP to reveal Buy (B) &amp; Sell (S) quick-add buttons</span>
            </div>
          </div>
        </section>

        <!-- Action Bar Above Analysis Workspace (Hidden until >= 1 leg exists) -->
        <div class="ob-action-bar" id="ob-action-bar" hidden>
          <button type="button" class="ob-btn-notes" id="ob-btn-notes">NOTES</button>
          <div class="ob-active-trade-title" id="ob-active-trade-title"></div>
          <div class="ob-action-right">
            <button type="button" class="ob-btn-close-strat" id="ob-btn-close-strat" hidden>CLOSE STRATEGY</button>
            <div class="ob-save-wrap" id="ob-save-wrap">
              <button type="button" class="ob-btn-save" id="ob-btn-save">SAVE STRATEGY</button>
              <div class="ob-save-popover" id="ob-save-popover" hidden>
                <label class="ob-save-field">
                  <span>Strategy Name</span>
                  <input type="text" id="ob-save-name" placeholder="Enter strategy name" maxlength="80">
                </label>
                <div class="ob-save-to-wrap">
                  <button type="button" class="ob-save-to-trigger" id="ob-save-to-trigger" aria-expanded="false">SAVE STRATEGY TO ▾</button>
                  <div class="ob-save-menu" id="ob-save-menu" hidden>
                    <button type="button" data-save-bucket="real"><i class="ob-menu-dot ob-dot-real">●</i><span>Real Portfolio</span></button>
                    <button type="button" data-save-bucket="paper"><i class="ob-menu-dot ob-dot-paper">●</i><span>Paper Portfolio</span></button>
                    <button type="button" data-save-bucket="custom"><i class="ob-menu-dot ob-dot-custom">●</i><span>Custom Portfolio</span></button>
                  </div>
                </div>
                <button type="button" class="ob-btn-primary ob-save-direct-btn" id="ob-save-direct">SAVE</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Two-Column Analysis Workspace (34% Positions & Summary / 66% 4-Tab Analysis) -->
        <div class="ob-workspace" id="ob-workspace" hidden>
          <!-- Left Card: Strategy Positions + 8 Summary Metrics -->
          <section class="ob-card ob-positions-card" aria-label="Strategy Positions">
            <div>
              <div class="ob-pos-head">
                <span class="ob-pos-title">Strategy Positions</span>
                <button type="button" class="ob-btn-reset" id="ob-btn-reset">RESET</button>
              </div>
              <div class="ob-pos-subhead">
                <label class="ob-check-lbl"><input type="checkbox" id="ob-select-all" checked><span>Select All</span></label>
                <button type="button" class="ob-btn-sort" id="ob-btn-sort" title="Sort legs by expiry and strike" aria-label="Sort positions">⇅</button>
              </div>
              <div class="ob-pos-list" id="ob-pos-list"></div>
            </div>

            <table class="ob-metrics-table" aria-label="Strategy summary metrics">
              <tbody>
                <tr><td>Prob. of Profit</td><td id="ob-m-pop">—</td></tr>
                <tr><td>Max. Profit</td><td id="ob-m-maxprofit">—</td></tr>
                <tr><td>Max. Loss</td><td id="ob-m-maxloss">—</td></tr>
                <tr><td>Max. RR Ratio</td><td id="ob-m-rr">—</td></tr>
                <tr><td>Breakevens</td><td id="ob-m-be">—</td></tr>
                <tr><td>Total PNL</td><td id="ob-m-pnl">—</td></tr>
                <tr><td id="ob-m-credit-lbl">Net Credit</td><td id="ob-m-credit">—</td></tr>
                <tr><td>Estimated Margin/Premium</td><td id="ob-m-margin">—</td></tr>
              </tbody>
            </table>
          </section>

          <!-- Right Card: 4 Opstra Tabs (PAYOFF CHART, FUTURES CHART, GREEKS, P&L) + Refresh -->
          <section class="ob-card ob-analysis-card" aria-label="Strategy analysis">
            <div class="ob-tabs-row">
              <div class="ob-tabs" role="tablist" aria-label="Builder analysis tabs">
                <button type="button" class="ob-tab-btn active" data-ob-tab="payoff" role="tab" aria-selected="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M19 9l-5 5-4-4-3 3"/></svg>
                  PAYOFF CHART
                </button>
                <button type="button" class="ob-tab-btn" data-ob-tab="futures" role="tab" aria-selected="false">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M7 14l4-4 3 3 5-6"/></svg>
                  FUTURES CHART
                </button>
                <button type="button" class="ob-tab-btn" data-ob-tab="greeks" role="tab" aria-selected="false">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h6M7 16h8"/></svg>
                  GREEKS
                </button>
                <button type="button" class="ob-tab-btn" data-ob-tab="pnl" role="tab" aria-selected="false">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
                  P&amp;L
                </button>
              </div>
              <button type="button" class="ob-refresh-btn" id="ob-btn-refresh" title="Refresh quotes and recalculate">↻</button>
            </div>

            <div class="ob-payoff-subbar" id="ob-payoff-subbar">
              <div></div>
              <div class="ob-chart-sym" id="ob-chart-sym">NIFTY</div>
              <div class="ob-basis-toggle">
                <span>SPOT</span>
                <label class="ob-switch" title="Toggle Spot / Futures basis">
                  <input type="checkbox" id="ob-basis-toggle" aria-label="Use Futures reference">
                  <span class="ob-slider"></span>
                </label>
                <span>FUTURES</span>
              </div>
            </div>

            <div class="ob-tab-stage" id="ob-tab-stage"></div>

            <!-- Payoff Bottom Bar: 5 Live Pills + Opstra What-If Sliders -->
            <div class="ob-payoff-extras" id="ob-payoff-extras">
              <div class="ob-greeks-strip">
                <span class="ob-greek-chip">Positional Delta: <strong id="ob-g-delta">0</strong></span>
                <span class="ob-greek-chip">Theta: <strong id="ob-g-theta">0</strong></span>
                <span class="ob-greek-chip">Gamma: <strong id="ob-g-gamma">0</strong></span>
                <span class="ob-greek-chip">Vega: <strong id="ob-g-vega">0</strong></span>
                <span class="ob-greek-chip ob-chip-pnl">Total PNL: <strong id="ob-g-pnl">₹ 0</strong></span>
              </div>

              <div class="ob-sliders-box" id="ob-sliders-box">
                <div class="ob-slider-row">
                  <span class="ob-sl-lbl">Spot (%):</span>
                  <div class="ob-sl-track-wrap">
                    <input type="range" id="ob-sl-spot" min="-20" max="20" step="0.5" value="0" aria-label="Spot percentage shift">
                    <span class="ob-sl-val ob-sl-val-spot" id="ob-sl-spot-val">0%</span>
                  </div>
                  <span class="ob-sl-help" title="Spot % change shows the effect of underlying price movement on the pay-off of your strategy.">?</span>
                </div>
                <div class="ob-slider-row">
                  <span class="ob-sl-lbl">IV (%):</span>
                  <div class="ob-sl-track-wrap">
                    <input type="range" id="ob-sl-iv" min="-15" max="30" step="0.5" value="0" aria-label="IV percentage point shift">
                    <span class="ob-sl-val ob-sl-val-iv" id="ob-sl-iv-val">0</span>
                  </div>
                  <span class="ob-sl-help" title="IV % change shows the effect of increasing or decreasing Implied Volatility across all option legs.">?</span>
                </div>
                <div class="ob-slider-row">
                  <span class="ob-sl-lbl">Next n Days:</span>
                  <div class="ob-sl-track-wrap">
                    <input type="range" id="ob-sl-days" min="0" max="30" step="1" value="0" aria-label="Next n Days elapsed">
                    <span class="ob-sl-val ob-sl-val-days" id="ob-sl-days-val">0</span>
                  </div>
                  <span class="ob-sl-help" title="Advance time forward by n calendar days (synced with Pay-off Date; disabled at 0 DTE).">?</span>
                </div>
                <div class="ob-sliders-reset-row" id="ob-sliders-reset-row" hidden>
                  <button type="button" class="ob-btn-reset-sl" id="ob-btn-reset-sl">Reset What-If Sliders</button>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div id="ob-modal-host"></div>
      </div>
    `;

    const el = id => host.querySelector('#ob-' + id);

    // === Builder Reactive State ===
    let instruments = [];
    let snap = null; // current symbol snapshot from IWSMOpstraFeed
    let legs = [];
    let outlook = 'Bullish';
    let chainOpen = false;
    let chainExpiry = '';
    let selectedManualExpiry = '';
    let expiryLoadSeq = 0;
    let chainRange = 'near'; // 'near' | 'all'
    let activeTab = 'payoff'; // 'payoff' | 'futures' | 'greeks' | 'pnl'
    let basis = 'spot'; // 'spot' | 'future'
    let payoffDate = ''; // ISO YYYY-MM-DD
    let spotShiftPct = 0;
    let ivShiftPp = 0;
    let nextNDays = 0;
    let greeksInDecimals = false;
    let greeksInRs = false;
    let futuresZoom = 'all';
    let sortAsc = true;
    let comboOpen = false, comboFilter = '';
    let activeCal = null; // { year, month, mode }
    let savePopoverOpen = false;
    let activeTradeId = null; // set when loaded via Portfolio ANALYZE TRADE
    let activeTradeName = '';
    let activeTradePortfolio = 'paper';
    let activeTradeNotes = '';
    let customManualPrice = null;
    let customManualIv = null;
    let futuresChartInst = null;
    let modal = null;
    let toastTimer = null;

    const ICON_EDIT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
    const ICON_FLIP = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>';
    const ICON_EXIT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';

    function showToast(text, isError = false, linkPortfolio = false) {
      const box = el('snackbar');
      if (!box) return;
      clearTimeout(toastTimer);
      if (!text) { box.hidden = true; return; }
      box.className = 'ob-snackbar' + (isError ? ' is-error' : '');
      const portfolioHref = document.getElementById('opstra-portfolio') ? '#opstra-portfolio' : 'market-analysis.html#opstra-portfolio';
      box.innerHTML = '<span>' + esc(text) + '</span>' +
        (linkPortfolio ? ` <a href="${portfolioHref}" class="ob-snack-link">View Portfolio →</a>` : '') +
        ' <button type="button" class="ob-snack-close" aria-label="Dismiss">×</button>';
      box.hidden = false;
      box.querySelector('.ob-snack-close').onclick = () => { box.hidden = true; };
      toastTimer = setTimeout(() => { box.hidden = true; }, 4500);
    }

    function updateHeaderModeLabel() {
      const ml = document.getElementById('mode-label');
      if (!ml) return;
      const asOfDay = snap?.asOfDay || F.todayIST();
      const src = snap?.source || 'Verified NSE/BSE quotes';
      ml.innerHTML = esc(src) + ' · <span style="white-space:nowrap">Valuation as of ' + esc(asOfDay) + '</span>';
    }

    function closeModal() {
      if (modal) {
        try { modal.close(); } catch {}
        modal.remove();
        modal = null;
      }
    }

    function openModal(title, bodyHtml, wide = false) {
      closeModal();
      modal = document.createElement('dialog');
      modal.className = 'ob-dialog' + (wide ? ' ob-dialog-wide' : '');
      modal.innerHTML = `<header><h2>${esc(title)}</h2><button type="button" class="ob-dialog-x" aria-label="Close ${esc(title)}">×</button></header><div class="ob-dialog-body">${bodyHtml}</div>`;
      el('modal-host').append(modal);
      modal.querySelector('header button').onclick = closeModal;
      modal.addEventListener('cancel', () => { const old = modal; modal = null; old.remove(); });
      modal.showModal();
      return modal;
    }

    function getRefPrice() {
      if (!snap) return 0;
      const base = basis === 'future' && snap.futures > 0 ? snap.futures : (snap.spot || snap.futures || 0);
      return base * (1 + spotShiftPct / 100);
    }

    function getBaseRefPrice() {
      if (!snap) return 0;
      return basis === 'future' && snap.futures > 0 ? snap.futures : (snap.spot || snap.futures || 0);
    }

    function getEarliestActiveExpiry() {
      const active = legs.filter(l => l.enabled && !l.closed && l.expiry);
      if (!active.length) return chainExpiry || snap?.defaultExpiry || '';
      return active.map(l => l.expiry).sort()[0];
    }

    function getFurthestActiveExpiry() {
      const active = legs.filter(l => l.enabled && !l.closed && l.expiry);
      if (!active.length) return snap?.expiries?.at(-1) || chainExpiry || snap?.defaultExpiry || '';
      return active.map(l => l.expiry).sort().at(-1);
    }

    function getMaxCalendarDate() {
      const asOf = snap?.asOfDay || F.todayIST();
      const candidates = [addDaysIso(asOf, 365)];
      if (snap?.expiries?.length) candidates.push(snap.expiries.at(-1));
      const activeExps = legs.filter(l => l.enabled && !l.closed && l.expiry).map(l => l.expiry);
      if (activeExps.length) candidates.push(...activeExps);
      return candidates.filter(Boolean).sort().at(-1) || addDaysIso(asOf, 365);
    }

    function getHorizonDte() {
      const asOf = snap?.asOfDay || F.todayIST();
      const exp = getFurthestActiveExpiry();
      return exp ? Math.max(0, F.dteBetween(asOf, exp)) : 0;
    }

    function isScenarioActive() {
      return nextNDays > 0 || spotShiftPct !== 0 || ivShiftPp !== 0;
    }

    // === Analytical Calculation Engine (Exact Opstra Math) ===
    function legCurrentPnl(leg) {
      const mark = leg.closed ? leg.exit : leg.current;
      return (mark - leg.entry) * leg.side * leg.lots * leg.lotSize;
    }

    function legScenarioPrice(leg, spotPx = getRefPrice(), daysElapsed = nextNDays, ivShift = ivShiftPp) {
      if (leg.closed) return leg.exit;
      if (!(daysElapsed > 0) && spotShiftPct === 0 && ivShift === 0) return leg.current;
      return legTheoValueAt(leg, spotPx, daysElapsed, ivShift);
    }

    function legScenarioPnl(leg, spotPx = getRefPrice(), daysElapsed = nextNDays, ivShift = ivShiftPp) {
      const px = legScenarioPrice(leg, spotPx, daysElapsed, ivShift);
      return (px - leg.entry) * leg.side * leg.lots * leg.lotSize;
    }

    function legTheoValueAt(leg, spotPx, daysElapsed = 0, ivShift = 0) {
      if (leg.closed) return leg.exit;
      if (leg.type === 'FUT') {
        const baseRef = getBaseRefPrice();
        const curFut = (leg.current > 0 ? leg.current : (snap?.futuresByExpiry?.[leg.expiry] || snap?.futures || baseRef));
        const carry = basis === 'spot' && baseRef > 0 && curFut > 0 ? (curFut - baseRef) : 0;
        return Math.max(0.05, spotPx + carry);
      }
      const asOf = snap?.asOfDay || F.todayIST();
      const remDays = Math.max(0, F.dteBetween(asOf, leg.expiry) - daysElapsed);
      const baseIv = Number.isFinite(leg.iv) && leg.iv > 0 ? leg.iv : (snap?.atmIv || 15);
      const vol = Math.max(0.005, (baseIv + ivShift) / 100);
      const r = 0.065;
      const q = basis === 'future' ? r : 0;
      return E.price(leg.type, spotPx, leg.strike, remDays, vol, r, q);
    }

    function legGreeksAt(leg, spotPx, daysElapsed = 0, ivShift = 0) {
      if (leg.closed) return { iv: 0, delta: 0, gamma: 0, theta: 0, vega: 0 };
      if (leg.type === 'FUT') return { iv: 0, delta: 1, gamma: 0, theta: 0, vega: 0 };
      const asOf = snap?.asOfDay || F.todayIST();
      const remDays = Math.max(0, F.dteBetween(asOf, leg.expiry) - daysElapsed);
      const baseIv = Number.isFinite(leg.iv) && leg.iv > 0 ? leg.iv : (snap?.atmIv || 15);
      const vol = Math.max(0.005, (baseIv + ivShift) / 100);
      const r = 0.065;
      const q = basis === 'future' ? r : 0;
      const g = E.greeks(leg.type, spotPx, leg.strike, remDays, vol, r, q, basis === 'future');
      return { iv: vol * 100, delta: g.delta, gamma: g.gamma, theta: g.theta, vega: g.vega };
    }

    function scaleGreek(rawVal, leg, isMoneyDefault = false) {
      // Exact Opstra Greeks scaling (verified on live Opstra!):
      // Greeks in Rs takes precedence -> raw * lots * lotSize * side
      // Greeks in Decimals -> raw * lots * side
      // Default (neither checked) -> raw * lots * side * 100 (for Delta/Gamma/Theta/Vega)
      const mult = greeksInRs ? (leg.lots * leg.lotSize) : greeksInDecimals ? leg.lots : (leg.lots * 100);
      return rawVal * leg.side * mult;
    }

    function estimateMargin(activeLegs, refPrice) {
      if (!activeLegs.length || !(refPrice > 0)) return 0;
      const openLegs = activeLegs.filter(l => !l.closed);
      if (!openLegs.length) return 0;
      let longOptPrem = 0;
      let futMargin = 0;
      let shortOptMargin = 0;
      const creditReceived = openLegs.reduce((s, l) => s + (l.type !== 'FUT' && l.side === -1 ? l.lots * l.lotSize * l.entry : 0), 0);

      for (const l of openLegs) {
        const units = l.lots * l.lotSize;
        if (l.type === 'FUT') futMargin += units * refPrice * 0.14;
        else if (l.side === 1) longOptPrem += units * l.entry;
      }

      // Compute hedged vs naked short option margin separately per side (CE / PE)
      let hasShortCE = false, hasShortPE = false;
      let ceMargin = 0, peMargin = 0;
      for (const optType of ['CE', 'PE']) {
        const shorts = openLegs.filter(l => l.type === optType && l.side === -1);
        const longs = openLegs.filter(l => l.type === optType && l.side === 1);
        if (!shorts.length) continue;
        if (optType === 'CE') hasShortCE = true; else hasShortPE = true;
        const shortUnits = shorts.reduce((s, l) => s + l.lots * l.lotSize, 0);
        const longUnits = longs.reduce((s, l) => s + l.lots * l.lotSize, 0);
        const hedgedUnits = Math.min(shortUnits, longUnits);
        const nakedUnits = Math.max(0, shortUnits - hedgedUnits);
        let sideM = nakedUnits * refPrice * 0.135;
        if (hedgedUnits > 0) {
          const avgShortK = shorts.reduce((s, l) => s + l.strike * l.lots * l.lotSize, 0) / shortUnits;
          const avgLongK = longs.reduce((s, l) => s + l.strike * l.lots * l.lotSize, 0) / longUnits;
          const spreadWidth = Math.abs(avgLongK - avgShortK);
          // Defined-risk spread margin is bounded by spread width (+ ~1.5% exposure buffer)
          const spreadRisk = spreadWidth > 0 ? hedgedUnits * spreadWidth + hedgedUnits * refPrice * 0.015 : hedgedUnits * refPrice * 0.035;
          sideM += Math.min(hedgedUnits * refPrice * 0.135, spreadRisk);
        }
        if (optType === 'CE') ceMargin = sideM; else peMargin = sideM;
      }

      // Iron Condor / Strangle / Iron Fly: market can breach only ONE side at expiry (NSE SPAN cross-side offset)
      if (hasShortCE && hasShortPE) {
        shortOptMargin = Math.max(ceMargin, peMargin) + Math.min(ceMargin, peMargin) * 0.25;
      } else {
        shortOptMargin = ceMargin + peMargin;
      }
      return Math.max(longOptPrem, Math.round(longOptPrem + futMargin + Math.max(0, shortOptMargin - creditReceived * 0.35)));
    }

    function computeBuilderAnalytics() {
      const enabledLegs = legs.filter(l => l.enabled);
      const openEnabled = enabledLegs.filter(l => !l.closed);
      const refBase = getBaseRefPrice();
      const refShifted = getRefPrice();
      if (!enabledLegs.length || !(refBase > 0)) {
        return { empty: true, reason: 'Please select atleast one leg for chart to plot' };
      }

      const asOf = snap?.asOfDay || F.todayIST();
      const firstExp = getEarliestActiveExpiry();
      const furthestExp = getFurthestActiveExpiry() || firstExp;
      const horizonDte = firstExp ? Math.max(0, F.dteBetween(asOf, firstExp)) : 0;
      const maxHorizonDte = furthestExp ? Math.max(horizonDte, F.dteBetween(asOf, furthestExp)) : horizonDte;
      const elapsed = Math.max(0, nextNDays);
      const targetDateIso = addDaysIso(asOf, elapsed);
      const atmIvDec = Math.max(0.05, ((snap?.atmIv || 15) + ivShiftPp) / 100);
      const remHorizonDays = Math.max(1, maxHorizonDte - Math.min(maxHorizonDte, elapsed));
      const sigmaMove = refShifted * atmIvDec * Math.sqrt(remHorizonDays / 365);

      const strikes = enabledLegs.filter(l => l.type !== 'FUT' && l.strike > 0).map(l => l.strike);
      const maxDist = Math.max(sigmaMove * 2.5, refBase * 0.11, ...strikes.map(k => Math.abs(k - refBase) + refBase * 0.04));
      const xMin = Math.max(1, refBase - maxDist);
      const xMax = refBase + maxDist;

      const evalExpiryPnl = px => enabledLegs.reduce((sum, l) => {
        if (l.closed) return sum + (l.exit - l.entry) * l.side * l.lots * l.lotSize;
        const val = l.type === 'FUT' ? px : (F.dteBetween(firstExp, l.expiry) > 0
          ? E.price(l.type, px, l.strike, F.dteBetween(firstExp, l.expiry), Math.max(0.005, ((l.iv || snap?.atmIv || 15) + ivShiftPp) / 100), 0.065, basis === 'future' ? 0.065 : 0)
          : Math.max(0, l.type === 'CE' ? px - l.strike : l.strike - px));
        return sum + (val - l.entry) * l.side * l.lots * l.lotSize;
      }, 0);

      const evalCurrentPnl = px => enabledLegs.reduce((sum, l) => {
        if (l.closed) return sum + (l.exit - l.entry) * l.side * l.lots * l.lotSize;
        const val = legTheoValueAt(l, px, elapsed, ivShiftPp);
        return sum + (val - l.entry) * l.side * l.lots * l.lotSize;
      }, 0);

      const N = 140;
      const curve = [];
      for (let i = 0; i <= N; i++) {
        const px = xMin + ((xMax - xMin) * i) / N;
        curve.push({ spot: px, expiry: evalExpiryPnl(px), current: evalCurrentPnl(px) });
      }

      // Exact breakpoints, Max Profit, Max Loss, POP
      const closedPnl = enabledLegs.filter(l => l.closed).reduce((s, l) => s + (l.exit - l.entry) * l.side * l.lots * l.lotSize, 0);
      const uniqueExps = [...new Set(openEnabled.map(l => l.expiry).filter(Boolean))];
      const sameExp = uniqueExps.length <= 1;
      let maxProfit = -Infinity, maxLoss = Infinity, breaks = [], pop = null;

      if (sameExp && openEnabled.length) {
        const knots = [...new Set([0, ...openEnabled.filter(l => l.type !== 'FUT').map(l => l.strike)])].sort((a, b) => a - b);
        const ys = knots.map(evalExpiryPnl);
        const rightSlope = openEnabled.reduce((s, l) => s + (l.type === 'PE' ? 0 : l.side * l.lots * l.lotSize), 0);
        const addB = x => { if (x > 0 && !breaks.some(v => Math.abs(v - x) < 0.05)) breaks.push(x); };
        knots.forEach((x, i) => {
          if (Math.abs(ys[i]) < 1e-4) addB(x);
          if (i && ys[i] * ys[i - 1] < 0) addB(knots[i - 1] - ys[i - 1] * (x - knots[i - 1]) / (ys[i] - ys[i - 1]));
        });
        const lastK = knots.at(-1), lastY = ys.at(-1);
        if (Math.abs(rightSlope) > 1e-6 && lastK - lastY / rightSlope > lastK) addB(lastK - lastY / rightSlope);
        breaks.sort((a, b) => a - b);
        maxProfit = rightSlope > 1e-6 ? Infinity : Math.max(...ys);
        const minY = rightSlope < -1e-6 ? -Infinity : Math.min(...ys);
        maxLoss = minY === -Infinity ? Infinity : Math.max(0, -minY);

        // Analytical lognormal POP over profitable segments
        const T = Math.max(0, horizonDte - elapsed) / 365;
        if (T > 0 && atmIvDec > 0) {
          const r = 0.065, q = basis === 'future' ? r : 0;
          const mu = Math.log(refShifted) + (r - q - atmIvDec * atmIvDec / 2) * T;
          const dist = x => x <= 0 ? 0 : x === Infinity ? 1 : E.cdf((Math.log(x) - mu) / (atmIvDec * Math.sqrt(T)));
          const cuts = [0, ...breaks, Infinity];
          let pSum = 0;
          for (let i = 1; i < cuts.length; i++) {
            const a = cuts[i - 1], b = cuts[i];
            const mid = b === Infinity ? Math.max(a * 1.15, a + refShifted * 0.2) : (a + b) / 2;
            if (evalExpiryPnl(mid) > 1e-4) pSum += dist(b) - dist(a);
          }
          pop = Math.max(0, Math.min(100, pSum * 100));
        }
      } else {
        // Mixed expiry (Calendar / Diagonal / FUT + OPT) -> compute from curve AND check asymptotic slopes
        const expYs = curve.map(c => c.expiry);
        const rightSlope = openEnabled.reduce((s, l) => s + (l.type === 'PE' ? 0 : l.side * l.lots * l.lotSize), 0);
        maxProfit = rightSlope > 1e-6 ? Infinity : Math.max(...expYs);
        const minY = rightSlope < -1e-6 ? -Infinity : Math.min(...expYs);
        maxLoss = minY === -Infinity ? Infinity : Math.max(0, -minY);
        for (let i = 1; i < curve.length; i++) {
          if (curve[i - 1].expiry * curve[i].expiry < 0) {
            const t = -curve[i - 1].expiry / (curve[i].expiry - curve[i - 1].expiry);
            breaks.push(curve[i - 1].spot + (curve[i].spot - curve[i - 1].spot) * t);
          }
        }
        const T = Math.max(0, horizonDte - elapsed) / 365;
        if (T > 0 && atmIvDec > 0) {
          const r = 0.065, q = basis === 'future' ? r : 0;
          const mu = Math.log(refShifted) + (r - q - atmIvDec * atmIvDec / 2) * T;
          const dist = x => x <= 0 ? 0 : x === Infinity ? 1 : E.cdf((Math.log(x) - mu) / (atmIvDec * Math.sqrt(T)));
          const cuts = [0, ...breaks, Infinity];
          let pSum = 0;
          for (let i = 1; i < cuts.length; i++) {
            const a = cuts[i - 1], b = cuts[i];
            const mid = b === Infinity ? Math.max(a * 1.15, a + refShifted * 0.2) : (a + b) / 2;
            if (evalExpiryPnl(mid) > 1e-4) pSum += dist(b) - dist(a);
          }
          pop = Math.max(0, Math.min(100, pSum * 100));
        }
      }

      // Live PNL (when sliders are 0, exact live mark-to-market; when sliders moved, theoretical scenario PNL!)
      const hasWhatIf = spotShiftPct !== 0 || ivShiftPp !== 0 || elapsed !== 0;
      const totalPnl = hasWhatIf
        ? evalCurrentPnl(refShifted)
        : enabledLegs.reduce((sum, l) => sum + legCurrentPnl(l), 0);

      // Net Credit / Net Debit
      const rawCredit = enabledLegs.reduce((s, l) => s + (l.type === 'FUT' ? 0 : -l.side * l.lots * l.lotSize * l.entry), 0);
      const netCredit = rawCredit > 0 ? rawCredit : 0;
      const estMargin = estimateMargin(enabledLegs, refBase);

      // Per-leg & Positional Greeks
      const greekRows = enabledLegs.map(l => {
        const rawG = legGreeksAt(l, refShifted, elapsed, ivShiftPp);
        return {
          leg: l,
          iv: rawG.iv,
          raw: rawG,
          disp: {
            delta: scaleGreek(rawG.delta, l),
            theta: scaleGreek(rawG.theta, l),
            gamma: scaleGreek(rawG.gamma, l),
            vega: scaleGreek(rawG.vega, l),
          },
        };
      });
      const totals = greekRows.reduce((acc, r) => ({
        delta: acc.delta + r.disp.delta,
        theta: acc.theta + r.disp.theta,
        gamma: acc.gamma + r.disp.gamma,
        vega: acc.vega + r.disp.vega,
      }), { delta: 0, theta: 0, gamma: 0, vega: 0 });

      const targetCurveLabel = elapsed > 0
        ? `On Target (${F.formatStampDDMMMYYYY(targetDateIso)}, T+${elapsed})`
        : (spotShiftPct !== 0 || ivShiftPp !== 0 ? `On Target (${F.formatStampDDMMMYYYY(asOf)}, Scenario)` : `On Target (${F.formatStampDDMMMYYYY(asOf)}, T+0)`);

      return {
        empty: false,
        curve,
        spot: refShifted,
        baseSpot: refBase,
        basis,
        expiry: firstExp,
        furthestExpiry: furthestExp,
        payoffDate: firstExp,
        targetDate: targetDateIso,
        targetCurveLabel,
        isExpiryPayoff: elapsed >= maxHorizonDte && ivShiftPp === 0,
        horizonDte,
        maxHorizonDte,
        elapsed,
        hasScenario: hasWhatIf,
        pop,
        maxProfit,
        maxLoss,
        breaks,
        totalPnl,
        closedPnl,
        rawCredit,
        netCredit,
        estMargin,
        greekRows,
        totals,
        stdDev: sigmaMove > 0 ? {
          minus2: Math.max(1, refShifted - 2 * sigmaMove),
          minus1: Math.max(1, refShifted - sigmaMove),
          plus1: refShifted + sigmaMove,
          plus2: refShifted + 2 * sigmaMove,
        } : null,
      };
    }

    // === Calendar Popover (Select Pay-off Date) ===
    function closeCal() {
      activeCal = null;
      el('payoff-cal').hidden = true;
      el('payoff-date').setAttribute('aria-expanded', 'false');
    }

    function renderCal() {
      if (!activeCal) return;
      const pop = el('payoff-cal');
      const { year, month, mode } = activeCal;
      const asOf = snap?.asOfDay || F.todayIST();
      const maxCalDate = getMaxCalendarDate();
      const activeExp = legs.length ? getEarliestActiveExpiry() : (el('expiry')?.value || chainExpiry || snap?.defaultExpiry || '');
      const selIso = payoffDate || asOf;
      const baseYr = Number(asOf.slice(0, 4)) || Number(F.todayIST().slice(0, 4));
      const maxYr = Number(maxCalDate.slice(0, 4)) || (baseYr + 5);

      let title = MONTH_NAMES_FULL[month] + ' ' + year;
      let body = '';
      if (mode === 'days') {
        const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
        const dim = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
        let cells = '';
        for (let i = 0; i < firstDow; i++) cells += '<span class="ob-cal-empty"></span>';
        for (let d = 1; d <= dim; d++) {
          const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const isSel = iso === selIso;
          const isTod = iso === asOf;
          const isPast = iso < asOf;
          const isExpiryDay = Boolean(snap?.expiries?.includes(iso));
          const isBeyondMax = iso > maxCalDate;
          const cls = [
            'ob-cal-day',
            isSel ? 'is-selected' : '',
            isTod ? 'is-today' : '',
            isExpiryDay ? 'is-expiry' : '',
            (isPast || isBeyondMax) && !isSel ? 'is-muted' : '',
          ].filter(Boolean).join(' ');
          cells += `<button type="button" class="${cls}" data-cal-iso="${iso}"${isPast ? ' disabled' : ''}${isExpiryDay ? ' title="Listed Expiry Date"' : ''}>${d}</button>`;
        }
        body = '<div class="ob-cal-dows">' + ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<span>${x}</span>`).join('') + '</div><div class="ob-cal-days">' + cells + '</div>';
      } else if (mode === 'months') {
        title = String(year);
        body = '<div class="ob-cal-months">' + MONTH_NAMES_SHORT.map((m, i) => `<button type="button" class="ob-cal-month${i === month ? ' is-selected' : ''}" data-cal-month="${i}">${m}</button>`).join('') + '</div>';
      } else {
        const yrs = [];
        for (let y = baseYr; y <= Math.max(maxYr, baseYr + 5); y++) yrs.push(y);
        title = 'Select Year';
        body = '<div class="ob-cal-years">' + yrs.map(y => `<button type="button" class="ob-cal-year${y === year ? ' is-selected' : ''}" data-cal-year="${y}">${y}</button>`).join('') + '</div>';
      }

      const presets = [
        { label: 'Today', iso: asOf },
        { label: '+7D', iso: addDaysIso(asOf, 7) },
        { label: '+15D', iso: addDaysIso(asOf, 15) },
        { label: '+30D', iso: addDaysIso(asOf, 30) },
        ...(activeExp && activeExp > asOf ? [{ label: 'Expiry', iso: activeExp }] : []),
      ];
      const presetsHtml = '<div class="ob-cal-presets" aria-label="Future date shortcuts">' +
        presets.map(p => `<button type="button" class="ob-cal-preset${p.iso === selIso ? ' is-active' : ''}" data-cal-iso="${p.iso}">${p.label}</button>`).join('') +
        '</div>';

      pop.innerHTML = `<div class="ob-cal-head">` +
        `<button type="button" class="ob-cal-nav" data-cal-nav-year="-1" title="Previous Year" aria-label="Previous Year">«</button>` +
        `<button type="button" class="ob-cal-nav" data-cal-nav="-1" title="Previous Month" aria-label="Previous Month">‹</button>` +
        `<button type="button" class="ob-cal-title" data-cal-toggle="1" title="Switch Month/Year view">${esc(title)}</button>` +
        `<button type="button" class="ob-cal-nav" data-cal-nav="1" title="Next Month" aria-label="Next Month">›</button>` +
        `<button type="button" class="ob-cal-nav" data-cal-nav-year="1" title="Next Year" aria-label="Next Year">»</button>` +
        `</div>${body}${presetsHtml}`;
      pop.hidden = false;
    }

    function openCal() {
      if (activeCal) { closeCal(); return; }
      const asOf = snap?.asOfDay || F.todayIST();
      const refIso = payoffDate || asOf;
      const [y, m] = refIso.split('-').map(Number);
      activeCal = { year: y || Number(asOf.slice(0, 4)), month: (m || Number(asOf.slice(5, 7))) - 1, mode: 'days' };
      el('payoff-date').setAttribute('aria-expanded', 'true');
      renderCal();
    }

    function applyPayoffDate(nextIso) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(nextIso)) { renderAll(); return; }
      const asOf = snap?.asOfDay || F.todayIST();
      if (nextIso < asOf) {
        showToast('Past dates belong in Options Simulator — Builder evaluates Today and future dates (' + F.isoToDDMMYYYY(asOf) + ' onward).', true);
        renderAll();
        return;
      }
      payoffDate = nextIso;
      nextNDays = Math.max(0, F.dteBetween(asOf, nextIso));

      // If no legs exist yet and selected expiry is earlier than the chosen future date, align manual expiry & chain to nearest expiry >= nextIso
      if (!legs.length && snap?.expiries?.length) {
        const curSelExp = el('expiry')?.value || chainExpiry || '';
        if (!curSelExp || curSelExp < nextIso) {
          const matchedExp = snap.expiries.find(e => e >= nextIso) || snap.expiries.at(-1);
          if (matchedExp) {
            selectedManualExpiry = matchedExp;
            if (el('expiry')) el('expiry').value = matchedExp;
            chainExpiry = matchedExp;
            const mySeq = ++expiryLoadSeq;
            F.loadExpiryChain(snap, matchedExp).then(() => {
              if (mySeq !== expiryLoadSeq) return;
              syncManualForm(true);
              renderAll();
            }).catch(() => {});
          }
        }
        showToast(`Future Target Date set to ${F.isoToDDMMYYYY(nextIso)} (T+${nextNDays}d). Add any position to inspect projected P&L & Greeks.`);
      } else if (legs.length) {
        const furthestExp = getFurthestActiveExpiry();
        if (furthestExp && nextIso > furthestExp) {
          showToast(`Target Date ${F.isoToDDMMYYYY(nextIso)} is past final expiry (${F.isoToDDMMYYYY(furthestExp)}) — showing settled expiry payoff.`);
        } else if (nextNDays > 0) {
          showToast(`Projecting positions on ${F.isoToDDMMYYYY(nextIso)} (T+${nextNDays} days ahead).`);
        }
      }
      renderAll();
    }

    // === Underlying Combobox ===
    function renderCombo() {
      const box = el('search-matches'), inp = el('symbol-search');
      if (!comboOpen) { box.hidden = true; inp.setAttribute('aria-expanded', 'false'); return; }
      const matches = F.searchInstruments(instruments, comboFilter).slice(0, 60);
      inp.setAttribute('aria-expanded', 'true');
      box.hidden = false;
      if (!matches.length) {
        box.innerHTML = `<div class="ob-combo-empty">No data available for "${esc(comboFilter.trim().toUpperCase())}"</div>`;
        return;
      }
      const curKey = snap ? snap.exchange + '|' + snap.symbol : 'nse_fo|NIFTY';
      box.innerHTML = matches.map(x => {
        const k = x.exchange + '|' + x.symbol;
        const alias = F.aliasesFor(x.symbol)[0] || '';
        const tag = x.exchange === 'bse_fo' ? 'BSE' : x.kind === 'index' ? 'INDEX' : 'NSE';
        return `<button type="button" role="option" class="ob-combo-item${k === curKey ? ' is-selected' : ''}" data-pick-sym="${esc(k)}"><span>${esc(x.symbol)}${alias && alias !== x.symbol ? ' <small>' + esc(alias) + '</small>' : ''}</span><span class="ob-combo-tag">${tag}</span></button>`;
      }).join('');
    }

    function closeCombo(restore = true) {
      comboOpen = false;
      comboFilter = '';
      if (restore && snap) el('symbol-search').value = snap.symbol;
      renderCombo();
    }

    // === Templates & Quick Config Modal ===
    function renderTemplates() {
      const order = REF_ORDER[outlook] || REF_ORDER.Bullish;
      host.querySelectorAll('#ob-outlooks .ob-cat-btn').forEach(b => {
        const act = b.dataset.outlook === outlook;
        b.classList.toggle('active', act);
        b.setAttribute('aria-selected', String(act));
      });
      el('templates').innerHTML = order.map(name => {
        const idx = E.templates.findIndex(t => displayTplName(t) === name);
        if (idx < 0) return '';
        const tpl = E.templates[idx];
        return `<button type="button" class="ob-tpl-card" data-tpl-idx="${idx}" title="Load ${esc(name)}">${buildStrategyCardSvg(tpl)}<span class="ob-tpl-name">${esc(name)}</span></button>`;
      }).join('');
    }

    function pickNearestStrike(strikes, target) {
      if (!strikes.length) return target;
      return strikes.reduce((best, k) => (Math.abs(k - target) < Math.abs(best - target) ? k : best), strikes[0]);
    }

    function deployTemplateDirect(tplIndex, customLegs = null, replaceExisting = true) {
      if (!snap) return;
      const tpl = E.templates[tplIndex];
      if (!tpl) return;
      const exp = el('expiry').value || snap.defaultExpiry || snap.expiries[0] || '';
      const chain = snap.chainsByExpiry[exp] || [];
      const strikes = chain.map(r => r.strike);
      const refPx = snap.futures || snap.spot || 25000;
      const step = strikes.length >= 2 ? Math.min(...strikes.slice(1).map((k, i) => k - strikes[i]).filter(d => d > 0)) : 50;
      const atm = pickNearestStrike(strikes, refPx);
      const nextExp = snap.expiries.find(e => e > exp) || exp;

      const built = (customLegs || tpl.legs.map(([side, type, offset = 0, lots = 1, extra = 0]) => ({
        side, type, lots,
        expiry: extra > 0 ? nextExp : exp,
        strike: type === 'FUT' ? 0 : pickNearestStrike(strikes, atm + offset * step),
      }))).map(spec => {
        const useChain = snap.chainsByExpiry[spec.expiry] || (spec.expiry === exp ? chain : []);
        const row = useChain.find(r => r.strike === spec.strike);
        const sideObj = spec.type === 'CE' ? row?.ce : spec.type === 'PE' ? row?.pe : null;
        let px = spec.type === 'FUT' ? (snap.futuresByExpiry?.[spec.expiry] || snap.futures || refPx) : (sideObj?.ltp || 0);
        const iv = sideObj?.iv || snap.atmIv || 15;
        if (!(px > 0) && spec.type !== 'FUT') {
          const dte = Math.max(1, F.dteBetween(snap.asOfDay, spec.expiry));
          px = Number(E.price(spec.type, refPx, spec.strike, dte, iv / 100, 0.065, 0).toFixed(2));
        }
        return {
          id: uid('leg'),
          expiry: spec.expiry,
          type: spec.type,
          strike: spec.type === 'FUT' ? 0 : spec.strike,
          side: spec.side,
          lots: Math.max(1, Number(spec.lots) || 1),
          lotSize: snap.lotSize || 1,
          entry: Number(Number(px).toFixed(2)),
          current: Number(Number(px).toFixed(2)),
          exit: 0,
          iv,
          enabled: true,
          closed: false,
        };
      });

      if (replaceExisting) {
        legs = built;
        activeTradeId = null;
        activeTradeName = displayTplName(tpl);
        activeTradeNotes = '';
      } else {
        legs.push(...built);
      }
      payoffDate = snap.asOfDay;
      nextNDays = 0;
      spotShiftPct = 0;
      ivShiftPp = 0;
      renderAll();
      showToast('Loaded ' + displayTplName(tpl) + ' (' + built.length + ' leg' + (built.length > 1 ? 's' : '') + ').');
    }

    async function openTemplateConfigModal(tplIndex) {
      if (!snap) return;
      const tpl = E.templates[tplIndex];
      if (!tpl) return;
      let exp = el('expiry').value || snap.defaultExpiry || snap.expiries[0] || '';
      if (exp && !(snap.chainsByExpiry[exp]?.length)) {
        await F.loadExpiryChain(snap, exp);
      }
      if (!(snap.chainsByExpiry[exp]?.length) && snap.defaultExpiry) {
        exp = snap.defaultExpiry;
      }
      const chain = snap.chainsByExpiry[exp] || [];
      const strikes = chain.map(r => r.strike);
      if (!strikes.length) { deployTemplateDirect(tplIndex); return; }
      const refPx = snap.futures || snap.spot || 25000;
      const step = strikes.length >= 2 ? Math.min(...strikes.slice(1).map((k, i) => k - strikes[i]).filter(d => d > 0)) : 50;
      const atm = pickNearestStrike(strikes, refPx);
      const nextExp = snap.expiries.find(e => e > exp) || exp;

      const legHtml = tpl.legs.map(([side, type, offset = 0, lots = 1, extra = 0], i) => {
        const defK = type === 'FUT' ? 0 : pickNearestStrike(strikes, atm + offset * step);
        const legExp = extra > 0 ? nextExp : exp;
        const badge = side === 1 ? `<span class="ob-leg-chip ob-chip-b">+${lots}x</span>` : `<span class="ob-leg-chip ob-chip-s">-${lots}x</span>`;
        return `<div class="ob-tpl-cfg-row" data-cfg-idx="${i}" data-cfg-side="${side}" data-cfg-type="${type}" data-cfg-lots="${lots}" data-cfg-extra="${extra}">
          ${badge}
          <label class="ob-underline-field">
            <span>${type === 'FUT' ? 'Futures Contract' : 'Select ' + type + ' Strike ' + (i + 1)}</span>
            ${type === 'FUT'
              ? `<input type="text" value="FUTURES (${F.isoToOpstraExpiry(legExp)})" readonly>`
              : `<select name="strike_${i}">${strikes.map(k => `<option value="${k}" ${k === defK ? 'selected' : ''}>${k} ${type}</option>`).join('')}</select>`}
          </label>
        </div>`;
      }).join('');

      const dom = openModal(displayTplName(tpl), `
        <form class="ob-tpl-cfg-form">
          <div class="ob-tpl-cfg-legs">${legHtml}</div>
          <div class="ob-tpl-cfg-meta">
            <label class="ob-underline-field">
              <span>Expiry</span>
              <select name="expiry">${snap.expiries.map(e => `<option value="${esc(e)}" ${e === exp ? 'selected' : ''}>${esc(F.isoToOpstraExpiry(e))}</option>`).join('')}</select>
            </label>
            <div class="ob-qty-wrap">
              <span class="ob-qty-lbl">Lot Multiplier</span>
              <div class="ob-stepper">
                <button type="button" data-mult="-1">−</button>
                <input type="number" name="mult" value="1" min="1" max="500">
                <button type="button" data-mult="1">+</button>
              </div>
            </div>
          </div>
          <div class="ob-tpl-cfg-err" id="ob-tpl-cfg-err" role="alert" hidden style="color:#dc2626;font-size:0.8rem;font-weight:600;margin:8px 0 4px;"></div>
          <div class="ob-modal-foot">
            <button type="button" class="ob-btn-outline" data-close-m="1">CANCEL</button>
            <button type="submit" class="ob-btn-primary">ADD STRATEGY</button>
          </div>
        </form>
      `);
      const form = dom.querySelector('form');
      form.elements.expiry.onchange = async () => {
        const errBox = form.querySelector('#ob-tpl-cfg-err');
        if (errBox) { errBox.hidden = true; errBox.textContent = ''; }
        const nextChosen = form.elements.expiry.value;
        await F.loadExpiryChain(snap, nextChosen);
        const nextChain = snap.chainsByExpiry[nextChosen] || [];
        const nextStrikes = nextChain.map(r => r.strike);
        if (!nextStrikes.length) return;
        const nextStep = nextStrikes.length >= 2 ? Math.min(...nextStrikes.slice(1).map((k, i) => k - nextStrikes[i]).filter(d => d > 0)) : 50;
        const nextAtm = pickNearestStrike(nextStrikes, snap.spot || snap.futures || refPx);
        tpl.legs.forEach(([, type, offset = 0], idx) => {
          if (type === 'FUT') return;
          const sel = form.elements['strike_' + idx];
          if (!sel) return;
          const defK = pickNearestStrike(nextStrikes, nextAtm + offset * nextStep);
          sel.innerHTML = nextStrikes.map(k => `<option value="${k}" ${k === defK ? 'selected' : ''}>${k} ${type}</option>`).join('');
        });
      };
      form.onclick = e => {
        if (e.target.dataset.closeM) closeModal();
        if (e.target.dataset.mult) form.elements.mult.value = Math.max(1, Math.min(500, (+form.elements.mult.value || 1) + +e.target.dataset.mult));
      };
      form.onsubmit = async e => {
        e.preventDefault();
        const chosenExp = form.elements.expiry.value;
        const needsBackExp = tpl.legs.some(l => (l[4] || 0) > 0);
        const nextE = snap.expiries.find(x => x > chosenExp) || '';
        if (needsBackExp && !nextE) {
          const msgTxt = 'Select an earlier front expiry — Calendar/Diagonal spreads require a later expiry for the back leg.';
          const errBox = form.querySelector('#ob-tpl-cfg-err');
          if (errBox) { errBox.textContent = msgTxt; errBox.hidden = false; }
          showToast(msgTxt, true);
          return;
        }
        await F.loadExpiryChain(snap, chosenExp);
        if (needsBackExp && nextE) await F.loadExpiryChain(snap, nextE);
        const mult = Math.max(1, +form.elements.mult.value || 1);
        const specs = [...form.querySelectorAll('.ob-tpl-cfg-row')].map((row, idx) => {
          const type = row.dataset.cfgType;
          const extra = +row.dataset.cfgExtra || 0;
          return {
            side: +row.dataset.cfgSide,
            type,
            lots: (+row.dataset.cfgLots || 1) * mult,
            expiry: extra > 0 ? nextE : chosenExp,
            strike: type === 'FUT' ? 0 : +form.elements['strike_' + idx].value,
          };
        });
        closeModal();
        deployTemplateDirect(tplIndex, specs, true);
      };
    }

    // === Manual Form Sync ===
    function syncManualForm(preserveStrike = false, keepOverrides = false) {
      if (!snap) return;
      if (!keepOverrides) { customManualPrice = null; customManualIv = null; }
      const seg = el('segment').value;
      const isOpt = seg === 'Options';
      el('strike-wrap').hidden = !isOpt;
      el('opttype-wrap').hidden = !isOpt;
      el('chip-iv-wrap').hidden = !isOpt;
      el('chip-price-lbl').textContent = isOpt ? 'Option Price:' : 'Futures Price:';

      const expSel = el('expiry');
      const prevExp = selectedManualExpiry || expSel.value;
      const futExps = Object.keys(snap.futuresByExpiry || {}).filter(e => snap.futuresByExpiry[e] > 0).sort();
      const list = isOpt ? (snap.expiries || []) : (futExps.length ? futExps : (snap.expiries || []).slice(0, 3));
      expSel.innerHTML = list.map(e => `<option value="${esc(e)}">${esc(F.isoToOpstraExpiry(e))}</option>`).join('');
      const canKeepPrev = preserveStrike && list.includes(prevExp) && (snap.chainsByExpiry[prevExp]?.length > 0 || !isOpt || prevExp === selectedManualExpiry);
      const chosenExp = canKeepPrev ? prevExp : (isOpt ? (snap.defaultExpiry || list[0] || '') : (list[0] || ''));
      if (chosenExp) {
        expSel.value = chosenExp;
        selectedManualExpiry = chosenExp;
      }

      if (isOpt) {
        const rows = snap.chainsByExpiry[chosenExp] || [];
        const strikes = rows.map(r => r.strike);
        const strikeSel = el('strike');
        const prevK = +strikeSel.value;
        const atm = pickNearestStrike(strikes, snap.spot || snap.futures || 0);
        strikeSel.innerHTML = strikes.map(k => `<option value="${k}">${k}</option>`).join('');
        const activeK = preserveStrike && strikes.includes(prevK) ? prevK : atm;
        if (activeK) strikeSel.value = String(activeK);

        const optType = el('opttype').value;
        const hit = rows.find(r => r.strike === activeK);
        const sideObj = optType === 'CE' ? hit?.ce : hit?.pe;
        const dispPx = customManualPrice !== null ? customManualPrice : (sideObj && sideObj.ltp > 0 ? sideObj.ltp : null);
        const dispIv = customManualIv !== null ? customManualIv : (sideObj && Number.isFinite(sideObj.iv) ? sideObj.iv : (sideObj && sideObj.ltp > 0 ? 0 : null));
        el('chip-price').textContent = dispPx !== null ? trimZero(dispPx, 2) : '—';
        el('chip-iv').textContent = dispIv !== null ? trimZero(dispIv, 2) : '—';
      } else {
        const fPx = customManualPrice !== null ? customManualPrice : (snap.futuresByExpiry?.[chosenExp] || snap.futures || snap.spot);
        el('chip-price').textContent = Number.isFinite(fPx) ? trimZero(fPx, 2) : '—';
      }
      el('chip-price-wrap').classList.toggle('is-custom', customManualPrice !== null);
      el('chip-iv-wrap').classList.toggle('is-custom', customManualIv !== null);
    }

    // === Option Chain Accordion (Exact 11 Opstra Columns + B/S Speed-Dial) ===
    function renderOptionChain() {
      const wrap = el('chain-body-wrap');
      wrap.hidden = !chainOpen;
      el('chain-toggle').setAttribute('aria-expanded', String(chainOpen));
      if (!chainOpen || !snap) return;

      const exps = snap.expiries || [];
      if (!chainExpiry || !exps.includes(chainExpiry)) chainExpiry = snap.defaultExpiry || exps[0] || '';
      el('chain-expiries').innerHTML = exps.map(e =>
        `<button type="button" class="ob-exp-tab${e === chainExpiry ? ' active' : ''}" data-chain-exp="${esc(e)}" role="tab" aria-selected="${e === chainExpiry}">${esc(F.isoToOpstraExpiry(e))}</button>`
      ).join('');
      host.querySelectorAll('.ob-range-btn').forEach(b => b.classList.toggle('active', b.dataset.range === chainRange));

      const allRows = snap.chainsByExpiry[chainExpiry] || [];
      const refPx = snap.futures || snap.spot || 0;
      const atmK = allRows.length ? pickNearestStrike(allRows.map(r => r.strike), refPx) : null;
      let rows = allRows;
      if (chainRange === 'near' && atmK !== null && allRows.length > 26) {
        const idx = allRows.findIndex(r => r.strike === atmK);
        if (idx >= 0) rows = allRows.slice(Math.max(0, idx - 12), idx + 13);
      }

      const maxCallOi = Math.max(0, ...allRows.map(r => r.ce?.oi || 0));
      const maxPutOi = Math.max(0, ...allRows.map(r => r.pe?.oi || 0));

      const stampStr = snap.asOfSec || String(snap.asOf || snap.asOfDay || '').replace('T', ' ');
      const stampBadge = snap.isLive ? `Live · ${stampStr.slice(-8)} IST` : `Snapshot · ${stampStr}`;
      const headStamp = el('chain-stamp');
      if (headStamp) headStamp.textContent = `(${stampBadge})`;
      el('chain-count').textContent = rows.length ? `Showing ${rows.length} of ${allRows.length} strikes (${F.isoToOpstraExpiry(chainExpiry)}) · ${stampBadge}` : 'No strikes loaded for this expiry';

      if (!rows.length) {
        el('chain-tbody').innerHTML = '<tr><td colspan="11" class="ob-empty">No option quotes loaded for ' + esc(F.isoToOpstraExpiry(chainExpiry)) + '. Select another expiry tab.</td></tr>';
        return;
      }

      el('chain-tbody').innerHTML = rows.map(r => {
        const ce = r.ce, pe = r.pe;
        const isAtm = r.strike === atmK;
        const isMaxC = maxCallOi > 0 && ce?.oi === maxCallOi;
        const isMaxP = maxPutOi > 0 && pe?.oi === maxPutOi;
        const callLtpCell = ce && ce.ltp > 0
          ? `<td class="ob-td-ltp ob-ltp-call" data-oc-fill="CE" data-oc-k="${r.strike}" tabindex="0" title="Click to load ${r.strike} CE in form, or use B/S"><span class="ob-ltp-val">${trimZero(ce.ltp, 2)}</span><span class="ob-bs-dial ob-dial-call"><button type="button" class="ob-dial-b" data-oc-add="CE" data-oc-k="${r.strike}" data-oc-side="1" title="Buy ${r.strike} CE">B</button><button type="button" class="ob-dial-s" data-oc-add="CE" data-oc-k="${r.strike}" data-oc-side="-1" title="Sell ${r.strike} CE">S</button></span></td>`
          : '<td class="ob-td-ltp">-</td>';
        const putLtpCell = pe && pe.ltp > 0
          ? `<td class="ob-td-ltp ob-ltp-put" data-oc-fill="PE" data-oc-k="${r.strike}" tabindex="0" title="Click to load ${r.strike} PE in form, or use B/S"><span class="ob-bs-dial ob-dial-put"><button type="button" class="ob-dial-b" data-oc-add="PE" data-oc-k="${r.strike}" data-oc-side="1" title="Buy ${r.strike} PE">B</button><button type="button" class="ob-dial-s" data-oc-add="PE" data-oc-k="${r.strike}" data-oc-side="-1" title="Sell ${r.strike} PE">S</button></span><span class="ob-ltp-val">${trimZero(pe.ltp, 2)}</span></td>`
          : '<td class="ob-td-ltp">-</td>';
        return `<tr${isAtm ? ' class="ob-row-atm"' : ''}>
          <td>${ce && Number.isFinite(ce.itmProb) ? trimZero(ce.itmProb, 1) : '-'}</td>
          <td>${ce && Number.isFinite(ce.iv) ? trimZero(ce.iv, 2) : '-'}</td>
          <td>${ce && Number.isFinite(ce.delta) ? trimZero(ce.delta * 100, 2) : '-'}</td>
          <td class="${isMaxC ? 'ob-max-oi' : ''}">${ce && Number.isFinite(ce.oi) ? numUs(ce.oi, 0) : '-'}</td>
          ${callLtpCell}
          <td class="ob-td-strike"><strong>${r.strike}</strong></td>
          ${putLtpCell}
          <td class="${isMaxP ? 'ob-max-oi' : ''}">${pe && Number.isFinite(pe.oi) ? numUs(pe.oi, 0) : '-'}</td>
          <td>${pe && Number.isFinite(pe.delta) ? trimZero(pe.delta * 100, 2) : '-'}</td>
          <td>${pe && Number.isFinite(pe.iv) ? trimZero(pe.iv, 2) : '-'}</td>
          <td>${pe && Number.isFinite(pe.itmProb) ? trimZero(pe.itmProb, 1) : '-'}</td>
        </tr>`;
      }).join('');
    }

    // === Futures Chart Renderer (Interactive ECharts Candlestick + 1σ/2σ Cone, Opstra Parity) ===
    function renderFuturesChart(container) {
      if (futuresChartInst) { try { futuresChartInst.dispose(); } catch {} futuresChartInst = null; }
      const hist = snap?.priceHistory || [];
      if (!hist.length) {
        container.innerHTML = '<p class="ob-empty">Historical futures price series unavailable for ' + esc(snap?.symbol || '') + '.</p>';
        return;
      }
      const latestIso = hist.at(-1).date;
      const cutoffDays = { '1m': 31, '3m': 92, '6m': 185, ytd: 365, '1y': 366, all: 9999 }[futuresZoom] || 9999;
      const minDate = futuresZoom === 'ytd' ? latestIso.slice(0, 4) + '-01-01' : (cutoffDays < 9999 ? addDaysIso(latestIso, -cutoffDays) : '');
      const sliced = minDate ? hist.filter(p => p.date >= minDate) : hist;
      const pts = sliced.length >= 2 ? sliced : (futuresZoom === 'ytd' ? hist.slice(-15) : (sliced.length ? sliced : hist));

      container.innerHTML = `
        <div class="ob-fut-chart-bar">
          <div class="ob-zoom-group">
            <span>Zoom</span>
            ${['1m', '3m', '6m', 'ytd', '1y', 'all'].map(z => `<button type="button" class="ob-zoom-btn${futuresZoom === z ? ' active' : ''}" data-fzoom="${z}">${z === 'ytd' ? 'YTD' : z === 'all' ? 'All' : z}</button>`).join('')}
          </div>
          <div class="ob-fut-dates">
            <span>From <strong>${esc(F.formatStampDDMMMYYYY(pts[0].date))}</strong></span>
            <span>To <strong>${esc(F.formatStampDDMMMYYYY(pts.at(-1).date))}</strong></span>
          </div>
        </div>
        <div class="ob-fut-echarts" id="ob-fut-echarts" style="width:100%;height:340px;"></div>`;

      container.querySelectorAll('[data-fzoom]').forEach(b => {
        b.onclick = () => { futuresZoom = b.dataset.fzoom; renderFuturesChart(container); };
      });

      const stage = container.querySelector('#ob-fut-echarts');
      const hasOhlc = pts.some(p => Number.isFinite(p.open) && Number.isFinite(p.high) && Number.isFinite(p.low) && p.high !== p.low);
      if (root.echarts && stage) {
        const isDark = document.documentElement.dataset.theme === 'dark';
        const horizon = Math.max(1, getHorizonDte() || 14);
        const ivDec = Math.max(0.05, ((snap?.atmIv || 15) + ivShiftPp) / 100);
        const lastPx = pts.at(-1).close || pts.at(-1).futures || pts.at(-1).spot;
        const projSteps = Math.min(18, Math.max(5, Math.round(horizon / 2)));
        const dates = pts.map(p => p.date);
        const ohlc = pts.map(p => {
          const c = p.close || p.futures || p.spot;
          return [p.open || c, c, p.low || c, p.high || c];
        });
        const p1Up = new Array(pts.length).fill(null);
        const p1Dn = new Array(pts.length).fill(null);
        const p2Up = new Array(pts.length).fill(null);
        const p2Dn = new Array(pts.length).fill(null);
        p1Up[pts.length - 1] = p1Dn[pts.length - 1] = p2Up[pts.length - 1] = p2Dn[pts.length - 1] = lastPx;
        for (let step = 1; step <= projSteps; step++) {
          const dAhead = Math.round((horizon * step) / projSteps);
          dates.push(addDaysIso(latestIso, Math.max(step, dAhead)));
          ohlc.push([null, null, null, null]);
          const sig = lastPx * ivDec * Math.sqrt(Math.max(1, dAhead) / 365);
          p1Up.push(Number((lastPx + sig).toFixed(2)));
          p1Dn.push(Number(Math.max(1, lastPx - sig).toFixed(2)));
          p2Up.push(Number((lastPx + 2 * sig).toFixed(2)));
          p2Dn.push(Number(Math.max(1, lastPx - 2 * sig).toFixed(2)));
        }
        futuresChartInst = root.echarts.init(stage);
        futuresChartInst.setOption({
          animation: false,
          backgroundColor: 'transparent',
          tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
          grid: { left: 64, right: 24, top: 24, bottom: 32 },
          xAxis: {
            type: 'category',
            data: dates,
            axisLabel: { color: isDark ? '#9fb5d1' : '#4a6359', fontSize: 10.5 },
            axisLine: { lineStyle: { color: isDark ? '#284261' : '#cfe2d7' } },
          },
          yAxis: {
            scale: true,
            axisLabel: { color: isDark ? '#9fb5d1' : '#4a6359', fontSize: 10.5 },
            splitLine: { lineStyle: { color: isDark ? 'rgba(104,168,255,0.12)' : 'rgba(18,103,68,0.1)', type: 'dashed' } },
          },
          series: [
            hasOhlc
              ? { name: snap.symbol, type: 'candlestick', data: ohlc, itemStyle: { color: '#16a34a', color0: '#dc2626', borderColor: '#16a34a', borderColor0: '#dc2626' } }
              : { name: snap.symbol, type: 'line', showSymbol: false, data: ohlc.map(v => v[1]), lineStyle: { width: 2.2, color: isDark ? '#68a8ff' : '#126744' } },
            { name: '+1σ Cone', type: 'line', showSymbol: false, lineStyle: { width: 1.5, type: 'dashed', color: '#14b8a6' }, data: p1Up },
            { name: '-1σ Cone', type: 'line', showSymbol: false, lineStyle: { width: 1.5, type: 'dashed', color: '#14b8a6' }, data: p1Dn },
            { name: '+2σ Cone', type: 'line', showSymbol: false, lineStyle: { width: 1.3, type: 'dotted', color: '#f59e0b' }, data: p2Up },
            { name: '-2σ Cone', type: 'line', showSymbol: false, lineStyle: { width: 1.3, type: 'dotted', color: '#f59e0b' }, data: p2Dn },
          ],
        });
        setTimeout(() => { try { futuresChartInst?.resize(); } catch {} }, 40);
      }
    }

    // === Full Opstra-Parity Implied Volatility Charts Navigation ===
    function openIvChartModal() {
      if (!snap) return;
      if (root.IWSMIvChart?.open) {
        root.IWSMIvChart.open(snap.symbol, 'builder-start');
      } else {
        root.location.hash = '#iv-chart/' + encodeURIComponent(snap.symbol);
      }
    }

    // === Exit Position Modal (Exact Opstra Partial/Full Exit with Custom Exit Price) ===
    function openExitLegModal(leg) {
      if (leg.closed) {
        leg.closed = false;
        leg.exit = 0;
        renderAll();
        showToast('Reopened position.');
        return;
      }
      const oppBadge = leg.side === 1 ? '<span class="ob-side-badge is-sell">SELL</span>' : '<span class="ob-side-badge is-buy">BUY</span>';
      const titleName = `${snap.symbol} ${F.isoToOpstraExpiry(leg.expiry)} ${leg.type === 'FUT' ? 'FUTURES' : leg.strike + leg.type}`;
      const dom = openModal('EXIT POSITION', `
        <form class="ob-edit-form">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">${oppBadge}<strong>${esc(titleName)}</strong></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <label class="ob-underline-field"><input type="text" value="${trimZero(leg.entry, 2)}" readonly><span>ENTRY PRICE</span></label>
            <label class="ob-underline-field"><input type="text" value="${leg.lots}" readonly><span>CURRENT NO. OF LOTS</span></label>
            <label class="ob-underline-field"><input type="number" name="exitPrice" step="0.01" min="0" value="${Number.isFinite(leg.current) ? leg.current : leg.entry}" required><span>EXIT PRICE</span></label>
            <div class="ob-qty-wrap" style="flex-direction:column;align-items:flex-start;gap:4px;">
              <span class="ob-qty-lbl">NO. OF LOTS TO EXIT</span>
              <div class="ob-stepper">
                <button type="button" data-exlots="-1">−</button>
                <input type="number" name="exitLots" value="${leg.lots}" min="1" max="${leg.lots}" required>
                <button type="button" data-exlots="1">+</button>
              </div>
            </div>
          </div>
          <div class="ob-edit-foot" style="justify-content:space-between;align-items:center;">
            <span style="font-size:0.82rem;color:var(--ob-muted);font-weight:600;">LTP: ${trimZero(leg.current, 2)}</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="ob-btn-text" data-close-m="1">CANCEL</button>
              <button type="submit" class="ob-btn-primary">EXIT</button>
            </div>
          </div>
        </form>
      `);
      const form = dom.querySelector('form');
      form.onclick = e => {
        if (e.target.dataset.closeM) closeModal();
        if (e.target.dataset.exlots) {
          form.elements.exitLots.value = Math.max(1, Math.min(leg.lots, (+form.elements.exitLots.value || 1) + +e.target.dataset.exlots));
        }
      };
      form.onsubmit = e => {
        e.preventDefault();
        const exLots = Math.max(1, Math.min(leg.lots, +form.elements.exitLots.value || leg.lots));
        const exPx = Math.max(0, +form.elements.exitPrice.value || 0);
        if (exLots < leg.lots) {
          leg.lots -= exLots;
          legs.push({ ...leg, id: uid('leg'), lots: exLots, exit: exPx, closed: true });
        } else {
          leg.exit = exPx;
          leg.closed = true;
        }
        closeModal();
        renderAll();
        showToast(`Exited ${exLots}x ${titleName} @ ₹ ${trimZero(exPx, 2)}`);
      };
    }

    // === Custom Price / IV Override Modal for Manual Entry Chips ===
    function openQuoteOverrideModal(kind) {
      if (!snap) return;
      const isPrice = kind === 'price';
      const curText = el(isPrice ? 'chip-price' : 'chip-iv').textContent.replace(/,/g, '');
      const curNum = Number(curText);
      const val = Number.isFinite(curNum) ? curNum : '';
      const title = isPrice ? (el('segment').value === 'Futures' ? 'Custom Futures Entry Price' : 'Custom Option Entry Price') : 'Custom Option IV (%)';
      const dom = openModal(title, `
        <form class="ob-edit-form">
          <label class="ob-underline-field">
            <input type="number" name="val" step="${isPrice ? '0.01' : '0.1'}" min="0" value="${val}" required autofocus>
            <span>${isPrice ? 'Enter Entry Price (₹)' : 'Enter Implied Volatility (%)'}</span>
          </label>
          <div class="ob-edit-foot">
            <button type="button" class="ob-btn-text" data-reset-ov="1">USE LIVE</button>
            <button type="button" class="ob-btn-text" data-close-m="1">CANCEL</button>
            <button type="submit" class="ob-btn-primary">APPLY</button>
          </div>
        </form>
      `);
      const form = dom.querySelector('form');
      form.onclick = e => {
        if (e.target.dataset.closeM) closeModal();
        if (e.target.dataset.resetOv) {
          if (isPrice) customManualPrice = null; else customManualIv = null;
          closeModal();
          syncManualForm(true, true);
        }
      };
      form.onsubmit = e => {
        e.preventDefault();
        const v = Number(form.elements.val.value);
        if (Number.isFinite(v) && v >= 0) {
          if (isPrice) customManualPrice = v; else customManualIv = v;
        }
        closeModal();
        syncManualForm(true, true);
      };
    }

    // === Edit Position Modal (Exact Opstra Layout: step_45_shot_1_edit_position_modal.png) ===
    function openEditLegModal(leg) {
      const futExps = Object.keys(snap?.futuresByExpiry || {}).filter(e => snap.futuresByExpiry[e] > 0).sort();
      const exps = leg.type === 'FUT'
        ? (futExps.length ? [...new Set([...futExps, leg.expiry])].sort() : [leg.expiry])
        : (snap?.expiries?.length ? snap.expiries : [leg.expiry]);
      const curExp = exps.includes(leg.expiry) ? leg.expiry : exps[0];
      const chain = snap?.chainsByExpiry?.[curExp] || [];
      const strikes = chain.length ? chain.map(r => r.strike) : [leg.strike];
      if (leg.type !== 'FUT' && !strikes.includes(leg.strike)) strikes.push(leg.strike);
      strikes.sort((a, b) => a - b);

      const dom = openModal('Edit Position', `
        <form class="ob-edit-form">
          <label class="ob-underline-field">
            <select name="expiry">${exps.map(e => `<option value="${esc(e)}" ${e === leg.expiry ? 'selected' : ''}>${esc(F.isoToOpstraExpiry(e))}</option>`).join('')}</select>
            <span>Select Expiry</span>
          </label>
          ${leg.type !== 'FUT' ? `
            <label class="ob-underline-field">
              <select name="strike">${strikes.map(k => `<option value="${k}" ${k === leg.strike ? 'selected' : ''}>${k}</option>`).join('')}</select>
              <span>Select Option Strike</span>
            </label>
            <label class="ob-underline-field">
              <select name="type"><option value="CE" ${leg.type === 'CE' ? 'selected' : ''}>CE</option><option value="PE" ${leg.type === 'PE' ? 'selected' : ''}>PE</option></select>
              <span>Select Option Type</span>
            </label>` : ''}
          <div class="ob-radios">
            <label class="ob-radio"><input type="radio" name="side" value="1" ${leg.side === 1 ? 'checked' : ''}><span>Buy</span></label>
            <label class="ob-radio"><input type="radio" name="side" value="-1" ${leg.side === -1 ? 'checked' : ''}><span>Sell</span></label>
          </div>
          <div class="ob-qty-wrap">
            <span class="ob-qty-lbl">Lot Qty:</span>
            <div class="ob-stepper">
              <button type="button" data-elots="-1">−</button>
              <input type="number" name="lots" value="${leg.lots}" min="1" max="20000" required>
              <button type="button" data-elots="1">+</button>
            </div>
          </div>
          <label class="ob-underline-field">
            <input type="number" name="entry" step="0.01" min="0" value="${leg.entry}" required>
            <span>${leg.type === 'FUT' ? 'Modify Futures Entry Price' : 'Modify Options Entry Price'}</span>
          </label>
          <label class="ob-underline-field">
            <input type="number" name="exit" step="0.01" min="0" value="${leg.closed ? leg.exit : ''}" placeholder="Leave empty to stay open">
            <span>Enter Exit Price (Blank = Open)</span>
          </label>
          <div class="ob-edit-foot">
            <button type="button" class="ob-btn-text" data-close-m="1">CLOSE</button>
            <button type="submit" class="ob-btn-text ob-btn-text-strong">MODIFY</button>
            <button type="button" class="ob-btn-trash" data-del-leg="1" title="Delete Position" aria-label="Delete Position">🗑</button>
          </div>
        </form>
      `);
      const form = dom.querySelector('form');
      const syncEditEntryFromChain = () => {
        const expVal = form.elements.expiry.value;
        if (leg.type === 'FUT') {
          const fPx = snap?.futuresByExpiry?.[expVal] || snap?.futures;
          if (fPx > 0) form.elements.entry.value = Number(fPx.toFixed(2));
          return;
        }
        const kVal = +form.elements.strike.value;
        const tVal = form.elements.type.value;
        const row = (snap?.chainsByExpiry?.[expVal] || []).find(r => r.strike === kVal);
        const sObj = tVal === 'CE' ? row?.ce : row?.pe;
        if (sObj?.ltp > 0) form.elements.entry.value = Number(sObj.ltp.toFixed(2));
      };
      form.elements.expiry.onchange = async () => {
        const errBox = form.querySelector('#ob-tpl-cfg-err');
        if (errBox) { errBox.hidden = true; errBox.textContent = ''; }
        const nextChosen = form.elements.expiry.value;
        if (leg.type === 'FUT') {
          syncEditEntryFromChain();
          return;
        }
        await F.loadExpiryChain(snap, nextChosen);
        const nextChain = snap.chainsByExpiry[nextChosen] || [];
        const nextStrikes = nextChain.map(r => r.strike);
        if (!nextStrikes.length) return;
        const curK = +form.elements.strike.value || leg.strike;
        const pickedK = nextStrikes.includes(curK) ? curK : pickNearestStrike(nextStrikes, curK || snap.spot || snap.futures || 0);
        form.elements.strike.innerHTML = nextStrikes.map(k => `<option value="${k}" ${k === pickedK ? 'selected' : ''}>${k}</option>`).join('');
        form.elements.strike.value = String(pickedK);
        syncEditEntryFromChain();
      };
      if (form.elements.strike) form.elements.strike.onchange = syncEditEntryFromChain;
      if (form.elements.type) form.elements.type.onchange = syncEditEntryFromChain;
      form.onclick = e => {
        if (e.target.dataset.closeM) closeModal();
        if (e.target.dataset.elots) form.elements.lots.value = Math.max(1, Math.min(20000, (+form.elements.lots.value || 1) + +e.target.dataset.elots));
        if (e.target.dataset.delLeg) {
          legs = legs.filter(x => x.id !== leg.id);
          closeModal();
          renderAll();
        }
      };
      form.onsubmit = async e => {
        e.preventDefault();
        const nextExp = form.elements.expiry.value;
        const nextType = leg.type === 'FUT' ? 'FUT' : form.elements.type.value;
        const nextStrike = leg.type === 'FUT' ? 0 : +form.elements.strike.value;
        const nextSide = +form.elements.side.value;
        const nextLots = Math.max(1, +form.elements.lots.value || 1);
        const nextEntry = Math.max(0, +form.elements.entry.value || 0);
        const rawExit = String(form.elements.exit?.value ?? '').trim();
        const isClosed = rawExit !== '';
        const nextExit = isClosed ? Math.max(0, Number(rawExit) || 0) : 0;

        let nextCurrent = leg.current;
        let nextIv = leg.iv;
        if (nextExp !== leg.expiry || nextStrike !== leg.strike || nextType !== leg.type) {
          const mk = await F.lookupLegMark(snap.symbol, snap.exchange, { expiry: nextExp, type: nextType, strike: nextStrike, iv: leg.iv, entry: nextEntry });
          if (mk?.price > 0) nextCurrent = mk.price;
          if (mk?.iv > 0) nextIv = mk.iv;
        }
        Object.assign(leg, {
          expiry: nextExp, type: nextType, strike: nextStrike, side: nextSide,
          lots: nextLots, entry: nextEntry, current: nextCurrent, iv: nextIv, exit: nextExit, closed: isClosed,
        });
        closeModal();
        renderAll();
      };
    }

    // === Strategy Notes Rich-Text Modal (step_45_shot_2_notes_modal.png) ===
    function openNotesModal() {
      const dom = openModal('Strategy Notes', `
        <div class="ob-notes-modal">
          <div class="ob-notes-toolbar" role="toolbar" aria-label="Text formatting">
            <button type="button" data-cmd="formatBlock" data-val="H2">H2</button>
            <button type="button" data-cmd="formatBlock" data-val="H3">H3</button>
            <button type="button" data-cmd="bold"><strong>B</strong></button>
            <button type="button" data-cmd="italic"><em>I</em></button>
            <button type="button" data-cmd="insertUnorderedList">• List</button>
            <button type="button" data-cmd="insertOrderedList">1. List</button>
            <button type="button" data-cmd="insertHorizontalRule">—</button>
          </div>
          <div class="ob-notes-editor" id="ob-notes-editor" contenteditable="true" data-placeholder="Log your trading positions here.."></div>
          <div class="ob-modal-foot">
            <button type="button" class="ob-btn-text-red" data-close-m="1">CLOSE</button>
            <button type="button" class="ob-btn-primary" id="ob-notes-save">SAVE</button>
          </div>
        </div>
      `);
      const ed = dom.querySelector('#ob-notes-editor');
      ed.innerHTML = activeTradeNotes ? (/<[a-z][\s\S]*>/i.test(activeTradeNotes) ? sanitizeNotesHtml(activeTradeNotes) : esc(activeTradeNotes).replace(/\n/g, '<br>')) : '';
      dom.querySelector('.ob-notes-toolbar').onclick = e => {
        const b = e.target.closest('[data-cmd]');
        if (!b) return;
        ed.focus();
        try { document.execCommand(b.dataset.cmd, false, b.dataset.val || null); } catch {}
      };
      dom.querySelector('[data-close-m]').onclick = closeModal;
      dom.querySelector('#ob-notes-save').onclick = () => {
        const plain = (ed.innerText || '').trim();
        activeTradeNotes = plain ? sanitizeNotesHtml(ed.innerHTML) : '';
        if (activeTradeId) Store.updateNotes(activeTradeId, activeTradeNotes);
        closeModal();
        showToast('Strategy notes saved.');
      };
    }

    // === Analysis Right Card Renderer (4 Tabs) ===
    function renderAnalysisTabs(ana) {
      const stage = el('tab-stage');
      const subbar = el('payoff-subbar');
      const extras = el('payoff-extras');

      host.querySelectorAll('.ob-tab-btn').forEach(b => {
        const act = b.dataset.obTab === activeTab;
        b.classList.toggle('active', act);
        b.setAttribute('aria-selected', String(act));
      });
      subbar.hidden = activeTab !== 'payoff';
      extras.hidden = activeTab !== 'payoff';
      el('chart-sym').textContent = snap?.symbol || 'NIFTY';

      if (activeTab === 'payoff') {
        if (ana.empty) {
          stage.innerHTML = '<p class="ob-empty">' + esc(ana.reason) + '</p>';
          el('g-delta').textContent = '0'; el('g-theta').textContent = '0'; el('g-gamma').textContent = '0'; el('g-vega').textContent = '0'; el('g-pnl').textContent = '₹ 0';
          return;
        }
        root.IWSMPaperChart.render(stage, ana, { symbol: snap?.symbol || 'NIFTY' });
        const decD = greeksInDecimals ? 4 : 2;
        el('g-delta').textContent = numFixed(ana.totals.delta, decD);
        el('g-theta').textContent = numFixed(ana.totals.theta, 2);
        el('g-gamma').textContent = numFixed(ana.totals.gamma, greeksInDecimals ? 4 : 2);
        el('g-vega').textContent = numFixed(ana.totals.vega, 2);
        el('g-pnl').textContent = moneySigned(ana.totalPnl, 2);
        el('g-pnl').className = ana.totalPnl > 0.01 ? 'ob-val-gain' : ana.totalPnl < -0.01 ? 'ob-val-loss' : '';

        // Sync What-If Sliders (synced 1:1 with future Pay-off Date across full expiry horizon)
        const dSl = el('sl-days');
        const maxDaysSlider = Math.max(1, ana.maxHorizonDte || ana.horizonDte || 0, nextNDays);
        dSl.max = String(maxDaysSlider);
        dSl.value = String(Math.min(maxDaysSlider, nextNDays));
        dSl.disabled = (ana.maxHorizonDte || ana.horizonDte || 0) <= 0 && nextNDays <= 0;
        el('sl-spot').value = String(spotShiftPct);
        el('sl-iv').value = String(ivShiftPp);
        el('sl-spot-val').textContent = (spotShiftPct > 0 ? '+' : '') + spotShiftPct + '%';
        el('sl-iv-val').textContent = (ivShiftPp > 0 ? '+' : '') + ivShiftPp;
        el('sl-days-val').textContent = nextNDays > 0 ? `+${nextNDays}d (${F.isoToDDMMYYYY(ana.targetDate)})` : '0';
        el('sliders-reset-row').hidden = spotShiftPct === 0 && ivShiftPp === 0 && nextNDays === 0;
        return;
      }

      if (activeTab === 'futures') {
        renderFuturesChart(stage);
        return;
      }

      if (activeTab === 'greeks') {
        if (ana.empty) {
          stage.innerHTML = '<p class="ob-empty">Please select atleast one leg for Greek data</p>';
          return;
        }
        const decD = greeksInDecimals ? 4 : 2;
        const asOfG = snap?.asOfDay || F.todayIST();
        const scenNote = ana.hasScenario
          ? `<div class="ob-scenario-banner"><span>Projected Greeks on <strong>${esc(F.isoToDDMMYYYY(ana.targetDate))}</strong> (T+${ana.elapsed}d · Spot ₹${trimZero(ana.spot, 2)}${ivShiftPp ? ` · IV ${ivShiftPp > 0 ? '+' : ''}${ivShiftPp}pp` : ''})</span></div>`
          : '';
        const rowsHtml = ana.greekRows.map(r => {
          const l = r.leg;
          const lbl = `${l.side === 1 ? '+' : '-'}${l.lots}x ${F.isoToOpstraExpiry(l.expiry)} ${l.type === 'FUT' ? 'FUTURES' : l.strike + l.type}`;
          const remD = Math.max(0, F.dteBetween(ana.targetDate || asOfG, l.expiry));
          return `<tr>
            <td>${esc(lbl)}${ana.hasScenario ? ` <small style="opacity:.7">(${remD}d left)</small>` : ''}</td>
            <td>${l.type === 'FUT' ? '0' : trimZero(r.iv, 2)}</td>
            <td>${numFixed(r.disp.delta, decD)}</td>
            <td>${numFixed(r.disp.theta, 2)}</td>
            <td>${numFixed(r.disp.gamma, greeksInDecimals ? 4 : 2)}</td>
            <td>${numFixed(r.disp.vega, 2)}</td>
          </tr>`;
        }).join('');
        stage.innerHTML = `${scenNote}
          <div class="ob-table-scroll">
            <table class="ob-analysis-table">
              <thead><tr><th>Position</th><th>IV</th><th>Delta</th><th>Theta</th><th>Gamma</th><th>Vega</th></tr></thead>
              <tbody>
                ${rowsHtml}
                <tr class="ob-total-row">
                  <td></td><td><strong>Positional Greeks</strong></td>
                  <td><strong>${numFixed(ana.totals.delta, decD)}</strong></td>
                  <td><strong>${numFixed(ana.totals.theta, 2)}</strong></td>
                  <td><strong>${numFixed(ana.totals.gamma, greeksInDecimals ? 4 : 2)}</strong></td>
                  <td><strong>${numFixed(ana.totals.vega, 2)}</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="ob-greeks-checks">
            <label class="ob-check-lbl${greeksInRs ? ' is-disabled' : ''}"><input type="checkbox" id="ob-chk-dec" ${greeksInDecimals ? 'checked' : ''} ${greeksInRs ? 'disabled' : ''}><span>Greeks in Decimals</span></label>
            <label class="ob-check-lbl${greeksInDecimals ? ' is-disabled' : ''}"><input type="checkbox" id="ob-chk-rs" ${greeksInRs ? 'checked' : ''} ${greeksInDecimals ? 'disabled' : ''}><span>Greeks in Rs</span></label>
          </div>`;
        stage.querySelector('#ob-chk-dec').onchange = e => {
          greeksInDecimals = e.target.checked;
          if (greeksInDecimals) greeksInRs = false;
          renderAnalysisTabs(computeBuilderAnalytics());
        };
        stage.querySelector('#ob-chk-rs').onchange = e => {
          greeksInRs = e.target.checked;
          if (greeksInRs) greeksInDecimals = false;
          renderAnalysisTabs(computeBuilderAnalytics());
        };
        return;
      }

      // P&L Tab (only enabled legs; shows Live LTP + Projected Future Target Date Price & P&L when active)
      const pnlLegs = legs.filter(l => l.enabled);
      if (!pnlLegs.length) {
        stage.innerHTML = '<p class="ob-empty">Please select at least one leg for P&amp;L data</p>';
        return;
      }
      const scenOn = isScenarioActive();
      const targetIsoPnl = addDaysIso(snap?.asOfDay || F.todayIST(), Math.max(0, nextNDays));
      const refShiftedPnl = getRefPrice();
      const rowsHtml = pnlLegs.map(l => {
        const lbl = `${l.side === 1 ? '+' : '-'}${l.lots}x ${F.isoToOpstraExpiry(l.expiry)} ${l.type === 'FUT' ? 'FUTURES' : l.strike + l.type}`;
        const projPx = scenOn ? legScenarioPrice(l, refShiftedPnl, nextNDays, ivShiftPp) : l.current;
        const lp = scenOn ? legScenarioPnl(l, refShiftedPnl, nextNDays, ivShiftPp) : legCurrentPnl(l);
        const cls = lp > 0.01 ? 'ob-val-gain' : lp < -0.01 ? 'ob-val-loss' : '';
        return `<tr>
          <td>${esc(lbl)}</td>
          <td>${trimZero(l.entry, 2)}</td>
          <td>${l.closed ? '-' : trimZero(l.current, 2)}</td>
          ${scenOn ? `<td>${l.closed ? '-' : trimZero(projPx, 2)}</td>` : ''}
          <td>${l.closed ? trimZero(l.exit, 2) : '—'}</td>
          <td class="${cls}">${trimZero(lp, 2)}</td>
        </tr>`;
      }).join('');
      const totPnl = pnlLegs.reduce((s, l) => s + (scenOn ? legScenarioPnl(l, refShiftedPnl, nextNDays, ivShiftPp) : legCurrentPnl(l)), 0);
      const scenBannerPnl = scenOn
        ? `<div class="ob-scenario-banner"><span>Projected P&amp;L on <strong>${esc(F.isoToDDMMYYYY(targetIsoPnl))}</strong> (T+${nextNDays}d · Spot ₹${trimZero(refShiftedPnl, 2)}${ivShiftPp ? ` · IV ${ivShiftPp > 0 ? '+' : ''}${ivShiftPp}pp` : ''})</span></div>`
        : '';
      stage.innerHTML = `${scenBannerPnl}<div class="ob-table-scroll">
        <table class="ob-analysis-table">
          <thead><tr><th>Position</th><th>Entry Price</th><th>Current Price</th>${scenOn ? `<th>Projected (${esc(F.isoToDDMMYYYY(targetIsoPnl))})</th>` : ''}<th>Exit Price</th><th>${scenOn ? 'Projected P&amp;L' : 'P&amp;L'}</th></tr></thead>
          <tbody>
            ${rowsHtml}
            <tr class="ob-total-row"><td></td><td></td>${scenOn ? '<td></td>' : ''}<td></td><td><strong>${scenOn ? 'Total Projected P&amp;L' : 'Total P&amp;L'}</strong></td><td class="${totPnl > 0.01 ? 'ob-val-gain' : totPnl < -0.01 ? 'ob-val-loss' : ''}"><strong>${trimZero(totPnl, 2)}</strong></td></tr>
          </tbody>
        </table>
      </div>`;
    }

    // === Master Render ===
    function renderAll() {
      if (!snap) return;
      if (!comboOpen) el('symbol-search').value = snap.symbol;
      el('val-spot').textContent = Number.isFinite(snap.spot) ? trimZero(snap.spot, 2) : '—';
      el('val-fut').textContent = Number.isFinite(snap.futures) ? trimZero(snap.futures, 2) : '—';
      el('val-lot').textContent = snap.lotSize ? String(snap.lotSize) : '—';
      el('val-iv').textContent = Number.isFinite(snap.atmIv) ? trimZero(snap.atmIv, 2) : '—';
      el('val-ivp').textContent = Number.isFinite(snap.ivPercentile) ? trimZero(snap.ivPercentile, 2) : '—';
      el('btn-iv-chart').textContent = snap.symbol + ' IV Chart';

      const asOf = snap.asOfDay || F.todayIST();
      const dispPayoff = payoffDate || asOf;
      const activeRefExpiry = legs.length
        ? getEarliestActiveExpiry()
        : (el('expiry')?.value || chainExpiry || snap.defaultExpiry || asOf);
      const dteVal = Math.max(0, F.dteBetween(dispPayoff, activeRefExpiry));
      el('val-dte').textContent = String(dteVal);
      el('payoff-date').value = F.isoToDDMMYYYY(dispPayoff);
      if (activeCal) renderCal();

      updateHeaderModeLabel();
      renderOptionChain();

      const hasLegs = legs.length > 0;
      el('action-bar').hidden = !hasLegs;
      el('workspace').hidden = !hasLegs;
      if (!hasLegs) {
        savePopoverOpen = false;
        el('save-popover').hidden = true;
        if (el('pos-list')) el('pos-list').innerHTML = '';
        if (el('active-trade-title')) el('active-trade-title').textContent = '';
        for (const id of ['m-pop', 'm-maxprofit', 'm-maxloss', 'm-rr', 'm-be', 'm-pnl', 'm-credit', 'm-margin']) {
          if (el(id)) el(id).textContent = '—';
        }
        host.querySelectorAll('.ob-tab-btn').forEach(b => {
          const act = b.dataset.obTab === activeTab;
          b.classList.toggle('active', act);
          b.setAttribute('aria-selected', String(act));
        });
        window.dispatchEvent(new CustomEvent('iwsm:strategy-changed'));
        return;
      }

      el('active-trade-title').textContent = activeTradeId ? activeTradeName : '';
      el('btn-close-strat').hidden = !activeTradeId || legs.every(l => l.closed);
      el('save-name').value = activeTradeName || (snap.symbol + ' Strategy');
      el('select-all').checked = legs.length > 0 && legs.every(l => l.enabled);

      // Render Left Strategy Positions List (reflects future Target Date projection when Pay-off Date / What-If active)
      const scenOnList = isScenarioActive();
      const refShiftedList = getRefPrice();
      const scenHeadHtml = scenOnList
        ? `<div class="ob-pos-scenario-pill"><span>Projected: <strong>${esc(F.isoToDDMMYYYY(dispPayoff))}</strong> (T+${nextNDays}d)</span><button type="button" class="ob-pos-reset-date" data-reset-scenario="1">Today</button></div>`
        : '';
      el('pos-list').innerHTML = scenHeadHtml + legs.map((l, i) => {
        const pnl = scenOnList ? legScenarioPnl(l, refShiftedList, nextNDays, ivShiftPp) : legCurrentPnl(l);
        const projPx = scenOnList ? legScenarioPrice(l, refShiftedList, nextNDays, ivShiftPp) : l.current;
        const pnlCls = pnl > 0.01 ? 'ob-val-gain' : pnl < -0.01 ? 'ob-val-loss' : '';
        const nameLbl = `${l.lots}x ${F.isoToOpstraExpiry(l.expiry)} ${l.type === 'FUT' ? 'FUTURES' : l.strike + l.type}`;
        const pxTitle = scenOnList ? `Entry ₹${trimZero(l.entry, 2)} · Live ₹${trimZero(l.current, 2)} · Projected ₹${trimZero(projPx, 2)}` : `Entry ₹${trimZero(l.entry, 2)} · Current ₹${trimZero(l.current, 2)}`;
        return `<div class="ob-pos-row${!l.enabled ? ' is-disabled' : ''}${l.closed ? ' is-closed' : ''}" title="${esc(pxTitle)}">
          <input type="checkbox" class="ob-leg-chk" data-leg-idx="${i}" ${l.enabled ? 'checked' : ''} aria-label="Include ${esc(nameLbl)}">
          <span class="ob-side-badge ${l.side === 1 ? 'is-buy' : 'is-sell'}">${l.side === 1 ? 'B' : 'S'}</span>
          <span class="ob-leg-text">${esc(nameLbl)} - ₹ ${trimZero(l.entry, 2)} <strong class="${pnlCls}">(${trimZero(pnl, 2)})</strong></span>
          <div class="ob-leg-acts">
            <button type="button" class="ob-leg-ic ob-ic-edit" data-leg-act="edit" data-leg-idx="${i}" title="Edit Position" aria-label="Edit ${esc(nameLbl)}">${ICON_EDIT}</button>
            <span class="ob-status-dot ${l.closed ? 'is-closed' : 'is-open'}" title="${l.closed ? 'Closed' : 'Open'}">●</span>
            <button type="button" class="ob-leg-ic" data-leg-act="flip" data-leg-idx="${i}" title="Flip Buy/Sell" aria-label="Flip ${esc(nameLbl)}">${ICON_FLIP}</button>
            <button type="button" class="ob-leg-ic" data-leg-act="exit" data-leg-idx="${i}" title="${l.closed ? 'Reopen Leg' : 'Exit Leg at LTP'}" aria-label="Exit ${esc(nameLbl)}">${ICON_EXIT}</button>
          </div>
        </div>`;
      }).join('');

      const ana = computeBuilderAnalytics();
      if (ana.empty) {
        for (const id of ['m-pop', 'm-maxprofit', 'm-maxloss', 'm-rr', 'm-be', 'm-pnl', 'm-credit', 'm-margin']) el(id).textContent = '—';
      } else {
        const marginPct = v => (Number.isFinite(v) && ana.estMargin > 0) ? ` (${((v / ana.estMargin) * 100).toFixed(2)}%)` : '';
        el('m-pop').textContent = ana.pop === null ? 'NA%' : ana.pop.toFixed(2) + '%';
        el('m-maxprofit').textContent = ana.maxProfit === Infinity ? '₹ Undefined' : moneySigned(ana.maxProfit, 0) + marginPct(ana.maxProfit);
        el('m-maxprofit').className = ana.maxProfit > 0 ? 'ob-val-gain' : '';
        el('m-maxloss').textContent = ana.maxLoss === Infinity ? '₹ Undefined' : moneySigned(-Math.abs(ana.maxLoss), 0) + marginPct(-Math.abs(ana.maxLoss));
        el('m-maxloss').className = ana.maxLoss > 0 && ana.maxLoss !== Infinity ? 'ob-val-loss' : '';
        const rr = Number.isFinite(ana.maxProfit) && Number.isFinite(ana.maxLoss) && ana.maxProfit > 0 && ana.maxLoss > 0
          ? '1:' + (ana.maxProfit / ana.maxLoss).toFixed(2)
          : 'NA';
        el('m-rr').textContent = rr;
        el('m-be').textContent = ana.breaks.length ? ana.breaks.map(x => Number(x).toFixed(1)).join(' - ') : '—';
        el('m-pnl').textContent = moneySigned(ana.totalPnl, 0) + marginPct(ana.totalPnl);
        el('m-pnl').className = ana.totalPnl > 0.01 ? 'ob-val-gain' : ana.totalPnl < -0.01 ? 'ob-val-loss' : '';
        const isDebit = Number.isFinite(ana.rawCredit) && ana.rawCredit < -0.5;
        if (el('m-credit-lbl')) el('m-credit-lbl').textContent = isDebit ? 'Net Debit' : 'Net Credit';
        el('m-credit').textContent = isDebit ? moneySigned(ana.rawCredit, 0) : (ana.netCredit > 0 ? moneySigned(ana.netCredit, 0) : '₹ 0');
        el('m-margin').textContent = '₹ +' + Math.round(ana.estMargin).toLocaleString('en-US');
      }

      renderAnalysisTabs(ana);
      window.dispatchEvent(new CustomEvent('iwsm:strategy-changed'));
    }

    let symbolSwitchSeq = 0;
    async function switchSymbol(symbol, exchange = 'nse_fo', keepLegs = false) {
      const mySeq = ++symbolSwitchSeq;
      el('symbol-search').disabled = true;
      try {
        const loaded = await F.loadSymbolSnapshot(symbol, exchange);
        if (mySeq !== symbolSwitchSeq) return;
        snap = loaded;
        chainExpiry = snap.defaultExpiry || snap.expiries[0] || '';
        selectedManualExpiry = chainExpiry;
        if (!keepLegs) {
          legs = [];
          activeTradeId = null;
          activeTradeName = '';
          activeTradeNotes = '';
          payoffDate = snap.asOfDay;
          el('segment').value = 'Options';
          activeTab = 'payoff';
          basis = 'spot';
          if (el('basis-toggle')) el('basis-toggle').checked = false;
          greeksInDecimals = false;
          greeksInRs = false;
          sortAsc = true;
          customManualPrice = null;
          customManualIv = null;
        }
        spotShiftPct = 0; ivShiftPp = 0; nextNDays = 0;
        syncManualForm(false);
        renderTemplates();
        renderAll();
      } catch (err) {
        if (mySeq !== symbolSwitchSeq) return;
        showToast('Could not load ' + symbol + ': ' + (err.message || String(err)), true);
      } finally {
        if (mySeq === symbolSwitchSeq) el('symbol-search').disabled = false;
      }
    }

    let refreshInFlight = false;
    async function refreshMarks(silent = false) {
      if (!snap || refreshInFlight) return { skipped: true };
      if (silent) {
        if (comboOpen || activeCal || savePopoverOpen || modal) return { skipped: true };
        const ae = document.activeElement;
        if (ae && host.contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) return { skipped: true };
      }
      const reqSeq = symbolSwitchSeq;
      const reqSym = snap.symbol;
      const reqExch = snap.exchange;
      refreshInFlight = true;
      try {
        const nextSnap = await F.loadSymbolSnapshot(reqSym, reqExch, true);
        if (reqSeq !== symbolSwitchSeq || !snap || snap.symbol !== reqSym || snap.exchange !== reqExch) {
          return { skipped: true };
        }
        snap = nextSnap;
        if (selectedManualExpiry && selectedManualExpiry !== snap.defaultExpiry && snap.isLive) {
          await F.loadExpiryChain(snap, selectedManualExpiry, true);
          if (reqSeq !== symbolSwitchSeq) return { skipped: true };
        }
        if (chainOpen && chainExpiry && chainExpiry !== snap.defaultExpiry && chainExpiry !== selectedManualExpiry && snap.isLive) {
          await F.loadExpiryChain(snap, chainExpiry, true);
          if (reqSeq !== symbolSwitchSeq) return { skipped: true };
        }
        for (const l of legs) {
          if (l.closed) continue;
          const mk = await F.lookupLegMark(reqSym, reqExch, l, false);
          if (reqSeq !== symbolSwitchSeq) return { skipped: true };
          if (mk && mk.price > 0) {
            l.current = Number(mk.price.toFixed(2));
            if (mk.iv > 0) l.iv = mk.iv;
          }
        }
        if (reqSeq !== symbolSwitchSeq) return { skipped: true };
        syncManualForm(true);
        renderAll();
        if (!silent) showToast('Quotes refreshed for ' + snap.symbol + '.');
        return { source: snap.source, quoteStamp: String(snap.asOfSec || snap.asOf || snap.asOfDay || '').replace('T', ' '), live: Boolean(snap.isLive) };
      } catch (e) {
        if (!silent && reqSeq === symbolSwitchSeq) showToast('Refresh failed: ' + e.message, true);
        throw e;
      } finally {
        refreshInFlight = false;
      }
    }

    function saveCurrentToPortfolio(bucket) {
      if (!legs.length || !snap) return;
      const name = (el('save-name').value || '').trim() || activeTradeName || (snap.symbol + ' Strategy');
      const isSameTrade = Boolean(activeTradeId) && name.toLowerCase() === String(activeTradeName || '').toLowerCase();
      const saved = Store.save({
        id: isSameTrade ? activeTradeId : undefined,
        name,
        symbol: snap.symbol,
        exchange: snap.exchange,
        portfolio: bucket,
        lotSize: snap.lotSize,
        entrySpot: snap.spot || snap.futures || 0,
        currentSpot: snap.spot || snap.futures || 0,
        spotChangePct: snap.spotChangePct || 0,
        entryFutures: snap.futures || 0,
        payoffDate: payoffDate || getEarliestActiveExpiry(),
        notes: activeTradeNotes,
        legs: legs.map(l => ({ ...l })),
      });
      activeTradeId = saved.id;
      activeTradeName = saved.name;
      activeTradePortfolio = bucket;
      savePopoverOpen = false;
      el('save-popover').hidden = true;
      el('save-menu').hidden = true;
      if (root.IWSMOpstraPortfolio?.openBucket) root.IWSMOpstraPortfolio.openBucket(bucket);
      else { try { root.sessionStorage.setItem('iwsm_pending_portfolio_bucket', bucket); } catch {} }
      renderAll();
      const bucketLabel = bucket === 'real' ? 'Real Portfolio' : bucket === 'custom' ? 'Custom Portfolio' : 'Paper Portfolio';
      showToast(`Saved "${saved.name}" to ${bucketLabel}.`, false, true);
    }

    // === Wire All Interactive Events ===
    const symInp = el('symbol-search');
    symInp.addEventListener('focus', () => { closeCal(); comboOpen = true; comboFilter = ''; symInp.select(); renderCombo(); });
    symInp.addEventListener('input', e => { comboOpen = true; comboFilter = e.target.value || ''; renderCombo(); });
    symInp.addEventListener('keydown', async e => {
      if (e.key === 'Escape') { closeCombo(true); symInp.blur(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        const m = F.searchInstruments(instruments, symInp.value);
        if (!m.length) { showToast('No F&O instrument matches "' + symInp.value + '".', true); return; }
        closeCombo(false);
        symInp.value = m[0].symbol;
        symInp.blur();
        await switchSymbol(m[0].symbol, m[0].exchange, false);
      }
    });
    el('symbol-caret').onclick = () => { closeCal(); if (comboOpen) closeCombo(true); else { comboOpen = true; comboFilter = ''; symInp.focus(); renderCombo(); } };
    el('search-matches').onclick = async e => {
      const btn = e.target.closest('[data-pick-sym]');
      if (!btn) return;
      const [exch, sym] = btn.dataset.pickSym.split('|');
      closeCombo(false);
      symInp.value = sym;
      await switchSymbol(sym, exch, false);
    };

    // Pay-off Date Calendar Popover
    el('payoff-date').addEventListener('click', e => { e.stopPropagation(); closeCombo(true); openCal(); });
    el('payoff-date').addEventListener('keydown', e => {
      if (e.key === 'Escape') { closeCal(); renderAll(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        const iso = F.parseUserDate(el('payoff-date').value);
        closeCal();
        if (iso) applyPayoffDate(iso);
        else {
          showToast('Invalid date "' + el('payoff-date').value.trim() + '" — use DD-MM-YYYY format.', true);
          renderAll();
        }
      }
    });
    el('payoff-cal').addEventListener('click', e => {
      e.stopPropagation();
      if (!activeCal) return;
      const navYear = e.target.closest('[data-cal-nav-year]');
      if (navYear) {
        const dy = +navYear.dataset.calNavYear;
        const asOf = snap?.asOfDay || F.todayIST();
        const minY = Number(asOf.slice(0, 4)) || 2026;
        const maxY = Number(getMaxCalendarDate().slice(0, 4)) || (minY + 5);
        activeCal.year = Math.max(minY, Math.min(Math.max(maxY, minY + 5), activeCal.year + dy));
        renderCal();
        return;
      }
      const nav = e.target.closest('[data-cal-nav]');
      if (nav) {
        const d = +nav.dataset.calNav;
        if (activeCal.mode === 'days') {
          activeCal.month += d;
          if (activeCal.month < 0) { activeCal.month = 11; activeCal.year--; }
          if (activeCal.month > 11) { activeCal.month = 0; activeCal.year++; }
        } else activeCal.year += d;
        renderCal();
        return;
      }
      if (e.target.closest('[data-cal-toggle]')) {
        activeCal.mode = activeCal.mode === 'days' ? 'months' : activeCal.mode === 'months' ? 'years' : 'days';
        renderCal();
        return;
      }
      const mb = e.target.closest('[data-cal-month]');
      if (mb) { activeCal.month = +mb.dataset.calMonth; activeCal.mode = 'days'; renderCal(); return; }
      const yb = e.target.closest('[data-cal-year]');
      if (yb) { activeCal.year = +yb.dataset.calYear; activeCal.mode = 'months'; renderCal(); return; }
      const db = e.target.closest('[data-cal-iso]');
      if (db && !db.disabled) { const iso = db.dataset.calIso; closeCal(); applyPayoffDate(iso); }
    });

    el('btn-iv-chart').onclick = () => openIvChartModal();

    // Strategy Outlook & Cards
    el('outlooks').onclick = e => {
      const b = e.target.closest('[data-outlook]');
      if (!b) return;
      outlook = b.dataset.outlook;
      renderTemplates();
    };
    el('templates').onclick = e => {
      const card = e.target.closest('[data-tpl-idx]');
      if (!card) return;
      openTemplateConfigModal(+card.dataset.tplIdx);
    };

    // Manual Segment Entry Form
    el('segment').onchange = () => syncManualForm(true);
    el('expiry').onchange = async () => {
      if (!snap) return;
      const chosen = el('expiry').value;
      selectedManualExpiry = chosen;
      if (el('segment').value === 'Options' && !(snap.chainsByExpiry[chosen]?.length)) {
        el('strike').innerHTML = '<option value="">Loading…</option>';
        el('chip-price').textContent = '—';
        el('chip-iv').textContent = '—';
      }
      renderAll();
      const mySeq = ++expiryLoadSeq;
      await F.loadExpiryChain(snap, chosen);
      if (mySeq !== expiryLoadSeq) return;
      syncManualForm(true);
      renderAll();
    };
    el('strike').onchange = () => syncManualForm(true);
    el('opttype').onchange = () => syncManualForm(true);
    el('qty-minus').onclick = () => { el('qty').value = Math.max(1, (+el('qty').value || 1) - 1); };
    el('qty-plus').onclick = () => { el('qty').value = Math.min(20000, (+el('qty').value || 1) + 1); };
    el('chip-price-wrap').onclick = () => openQuoteOverrideModal('price');
    el('chip-iv-wrap').onclick = () => openQuoteOverrideModal('iv');

    el('manual-form').onsubmit = e => {
      e.preventDefault();
      if (!snap) return;
      const seg = el('segment').value;
      const exp = el('expiry').value || snap.defaultExpiry;
      const side = +(host.querySelector('input[name="ob-side"]:checked')?.value || 1);
      const lots = Math.max(1, Math.min(20000, +el('qty').value || 1));
      if (seg === 'Futures') {
        const livePx = snap.futuresByExpiry?.[exp] || snap.futures || snap.spot || 0;
        const px = customManualPrice !== null ? customManualPrice : livePx;
        if (!(px > 0)) { showToast('Futures quote unavailable for this expiry.', true); return; }
        legs.push({ id: uid('leg'), expiry: exp, type: 'FUT', strike: 0, side, lots, lotSize: snap.lotSize, entry: px, current: livePx || px, exit: 0, iv: null, enabled: true, closed: false });
      } else {
        const k = +el('strike').value;
        const typ = el('opttype').value;
        if (!Number.isFinite(k) || k <= 0) { showToast('Option chain strikes are unavailable or still loading for ' + F.isoToOpstraExpiry(exp) + '. Select another expiry.', true); return; }
        const row = (snap.chainsByExpiry[exp] || []).find(r => r.strike === k);
        const sideObj = typ === 'CE' ? row?.ce : row?.pe;
        const livePx = sideObj?.ltp || 0;
        const px = customManualPrice !== null ? customManualPrice : livePx;
        const ivVal = customManualIv !== null ? customManualIv : (sideObj?.iv || snap.atmIv || 15);
        if (!(px > 0)) { showToast('Option LTP unavailable for ' + k + ' ' + typ + '.', true); return; }
        legs.push({ id: uid('leg'), expiry: exp, type: typ, strike: k, side, lots, lotSize: snap.lotSize, entry: px, current: livePx || px, exit: 0, iv: ivVal, enabled: true, closed: false });
      }
      customManualPrice = null; customManualIv = null;
      syncManualForm(true, true);
      if (!payoffDate || payoffDate < snap.asOfDay) payoffDate = snap.asOfDay;
      renderAll();
    };

    // Collapsible Option Chain + B/S Speed Dial
    el('chain-toggle').onclick = () => {
      chainOpen = !chainOpen;
      renderOptionChain();
      if (chainOpen && snap?.isLive && chainExpiry && root.IWSMLiveSync?.hasLiveBackend?.()) {
        F.loadExpiryChain(snap, chainExpiry, true).then(() => renderOptionChain()).catch(() => {});
      }
    };
    el('chain-expiries').onclick = async e => {
      const b = e.target.closest('[data-chain-exp]');
      if (!b || !snap) return;
      chainExpiry = b.dataset.chainExp;
      el('chain-tbody').innerHTML = '<tr><td colspan="11" class="ob-empty">Loading ' + esc(F.isoToOpstraExpiry(chainExpiry)) + '…</td></tr>';
      await F.loadExpiryChain(snap, chainExpiry, Boolean(root.IWSMLiveSync?.hasLiveBackend?.()));
      renderOptionChain();
    };
    host.querySelector('.ob-chain-range-btns').onclick = e => {
      const b = e.target.closest('[data-range]');
      if (!b) return;
      chainRange = b.dataset.range;
      renderOptionChain();
    };
    el('chain-tbody').onclick = e => {
      const btn = e.target.closest('[data-oc-add]');
      if (btn && snap) {
        const typ = btn.dataset.ocAdd, k = +btn.dataset.ocK, side = +btn.dataset.ocSide;
        const row = (snap.chainsByExpiry[chainExpiry] || []).find(r => r.strike === k);
        const sideObj = typ === 'CE' ? row?.ce : row?.pe;
        if (!sideObj || !(sideObj.ltp > 0)) return;
        const lots = Math.max(1, +el('qty').value || 1);
        legs.push({
          id: uid('leg'), expiry: chainExpiry, type: typ, strike: k, side, lots,
          lotSize: snap.lotSize, entry: sideObj.ltp, current: sideObj.ltp, exit: 0,
          iv: sideObj.iv || snap.atmIv || 15, enabled: true, closed: false,
        });
        if (!payoffDate || payoffDate < snap.asOfDay) payoffDate = snap.asOfDay;
        renderAll();
        showToast(`Added ${side === 1 ? 'Buy' : 'Sell'} ${lots}x ${F.isoToOpstraExpiry(chainExpiry)} ${k}${typ} @ ₹${trimZero(sideObj.ltp, 2)}`);
        return;
      }
      // Direct click on CallLTP / PutLTP cell populates the manual Add Position form above (exact Opstra behavior!)
      const fillCell = e.target.closest('[data-oc-fill]');
      if (fillCell && snap) {
        const typ = fillCell.dataset.ocFill, k = +fillCell.dataset.ocK;
        el('segment').value = 'Options';
        selectedManualExpiry = chainExpiry;
        el('expiry').value = chainExpiry;
        el('opttype').value = typ;
        syncManualForm(true);
        el('strike').value = String(k);
        syncManualForm(true);
        el('manual-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
        showToast(`Loaded ${F.isoToOpstraExpiry(chainExpiry)} ${k} ${typ} into Add Position form.`);
      }
    };

    // Workspace Action Bar (NOTES, CLOSE STRATEGY with Confirmation Modal, SAVE STRATEGY)
    el('btn-notes').onclick = () => openNotesModal();
    el('btn-close-strat').onclick = () => {
      if (!activeTradeId) return;
      const dom = openModal('Close Strategy', `
        <p style="margin:0 0 16px;line-height:1.55;">Are you sure you want to close <strong>${esc(activeTradeName || 'this strategy')}</strong> at current market prices?</p>
        <div class="ob-modal-foot">
          <button type="button" class="ob-btn-outline" data-close-m="1">CANCEL</button>
          <button type="button" class="ob-btn-close-strat" id="ob-confirm-close-strat">CLOSE STRATEGY</button>
        </div>
      `);
      dom.querySelector('[data-close-m]').onclick = closeModal;
      dom.querySelector('#ob-confirm-close-strat').onclick = () => {
        for (const l of legs) {
          if (!l.closed) { l.exit = l.current || l.entry; l.closed = true; }
        }
        Store.save({
          id: activeTradeId, name: activeTradeName, symbol: snap.symbol, exchange: snap.exchange,
          portfolio: activeTradePortfolio, lotSize: snap.lotSize, entrySpot: snap.spot, currentSpot: snap.spot,
          spotChangePct: snap.spotChangePct, payoffDate, notes: activeTradeNotes, status: 'closed', legs,
        });
        closeModal();
        renderAll();
        showToast(`Strategy "${activeTradeName}" closed and saved.`, false, true);
      };
    };
    el('btn-save').onclick = e => {
      e.stopPropagation();
      savePopoverOpen = !savePopoverOpen;
      el('save-popover').hidden = !savePopoverOpen;
      if (savePopoverOpen) el('save-name').focus();
    };
    el('save-to-trigger').onclick = e => {
      e.stopPropagation();
      const menu = el('save-menu');
      menu.hidden = !menu.hidden;
      el('save-to-trigger').setAttribute('aria-expanded', String(!menu.hidden));
    };
    el('save-menu').onclick = e => {
      const b = e.target.closest('[data-save-bucket]');
      if (!b) return;
      saveCurrentToPortfolio(b.dataset.saveBucket);
    };
    el('save-direct').onclick = () => saveCurrentToPortfolio(activeTradePortfolio || 'paper');

    // Positions Left Card Controls
    el('btn-reset').onclick = () => {
      legs = []; activeTradeId = null; activeTradeName = ''; activeTradeNotes = '';
      spotShiftPct = 0; ivShiftPp = 0; nextNDays = 0;
      el('segment').value = 'Options';
      selectedManualExpiry = snap?.defaultExpiry || snap?.expiries?.[0] || '';
      activeTab = 'payoff';
      basis = 'spot';
      if (el('basis-toggle')) el('basis-toggle').checked = false;
      greeksInDecimals = false;
      greeksInRs = false;
      sortAsc = true;
      customManualPrice = null;
      customManualIv = null;
      payoffDate = snap?.asOfDay || F.todayIST();
      syncManualForm(false);
      renderAll();
    };
    el('select-all').onchange = e => {
      const v = e.target.checked;
      legs.forEach(l => { l.enabled = v; });
      renderAll();
    };
    el('btn-sort').onclick = () => {
      const dir = sortAsc ? 1 : -1;
      legs.sort((a, b) => dir * (a.expiry.localeCompare(b.expiry) || a.strike - b.strike || a.type.localeCompare(b.type)));
      sortAsc = !sortAsc;
      renderAll();
    };
    el('pos-list').onclick = e => {
      if (e.target.closest('[data-reset-scenario]')) {
        spotShiftPct = 0; ivShiftPp = 0; nextNDays = 0;
        payoffDate = snap?.asOfDay || F.todayIST();
        renderAll();
        return;
      }
      const chk = e.target.closest('.ob-leg-chk');
      if (chk) {
        const l = legs[+chk.dataset.legIdx];
        if (l) { l.enabled = chk.checked; renderAll(); }
        return;
      }
      const btn = e.target.closest('[data-leg-act]');
      if (!btn) return;
      const l = legs[+btn.dataset.legIdx];
      if (!l) return;
      const act = btn.dataset.legAct;
      if (act === 'edit') openEditLegModal(l);
      else if (act === 'flip') { l.side = -l.side; renderAll(); }
      else if (act === 'exit') openExitLegModal(l);
    };

    // Analysis Right Card Tabs, Basis Toggle, Refresh & What-If Sliders
    host.querySelectorAll('.ob-tab-btn').forEach(b => {
      b.onclick = () => { activeTab = b.dataset.obTab; renderAnalysisTabs(computeBuilderAnalytics()); };
    });
    el('basis-toggle').onchange = e => { basis = e.target.checked ? 'future' : 'spot'; renderAll(); };
    el('btn-refresh').onclick = () => refreshMarks();

    el('sl-spot').oninput = e => { spotShiftPct = +e.target.value; renderAll(); };
    el('sl-iv').oninput = e => { ivShiftPp = +e.target.value; renderAll(); };
    el('sl-days').oninput = e => {
      nextNDays = +e.target.value;
      const asOf = snap?.asOfDay || F.todayIST();
      payoffDate = addDaysIso(asOf, nextNDays);
      renderAll();
    };
    el('btn-reset-sl').onclick = () => {
      spotShiftPct = 0; ivShiftPp = 0; nextNDays = 0;
      payoffDate = snap?.asOfDay || F.todayIST();
      renderAll();
    };

    document.addEventListener('click', e => {
      if (comboOpen && !el('combobox')?.contains(e.target)) closeCombo(true);
      if (activeCal && !el('payoff-date-wrap')?.contains(e.target)) closeCal();
      if (savePopoverOpen && !el('save-wrap')?.contains(e.target)) {
        savePopoverOpen = false;
        el('save-popover').hidden = true;
        el('save-menu').hidden = true;
      }
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (activeCal) { closeCal(); return; }
      if (savePopoverOpen) {
        savePopoverOpen = false;
        el('save-popover').hidden = true;
        el('save-menu').hidden = true;
        return;
      }
      if (comboOpen) closeCombo(true);
    });

    // === Public Bridge for Portfolio "ANALYZE TRADE" & Legacy Compare/Screener Tabs ===
    async function loadPortfolioTrade(trade) {
      if (!trade || !Array.isArray(trade.legs)) return;
      await switchSymbol(trade.symbol || 'NIFTY', trade.exchange || 'nse_fo', true);
      legs = trade.legs.map(l => ({ ...l, lotSize: l.lotSize || snap.lotSize || 1 }));
      activeTradeId = trade.id;
      activeTradeName = trade.name;
      activeTradePortfolio = trade.portfolio || 'paper';
      activeTradeNotes = trade.notes || '';
      const asOf = snap.asOfDay || F.todayIST();
      payoffDate = (trade.payoffDate && trade.payoffDate >= asOf) ? trade.payoffDate : asOf;
      nextNDays = Math.max(0, F.dteBetween(asOf, payoffDate));
      activeTab = 'payoff';
      renderAll();
      root.location.hash = 'builder-start';
      host.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    root.IWSMOpstraBuilder = {
      loadPortfolioTrade,
      switchSymbol,
      refreshMarks,
      deployTemplateDirect,
      getState: () => ({ snap, legs: legs.slice(), activeTradeId, activeTradeName, payoffDate, basis }),
    };

    // Backward-compatible IWSMLab bridge so Compare & Screener tabs keep working cleanly!
    root.IWSMLab = Object.freeze({
      snapshot: () => {
        const asOf = snap?.asOfDay || F.todayIST();
        return {
          symbol: snap?.symbol || 'NIFTY',
          currency: 'INR',
          spot: snap?.spot || 25000,
          lotSize: snap?.lotSize || 65,
          days: Math.max(1, getHorizonDte() || 14),
          iv: snap?.atmIv || 15,
          step: 50,
          rate: 6.5,
          dividend: 0,
          legs: legs.map(l => ({
            id: l.id, enabled: l.enabled, type: l.type, strike: l.strike || snap?.spot || 25000,
            side: l.side, premium: l.entry, lots: l.lots,
            days: Math.max(1, F.dteBetween(asOf, l.expiry) || 14),
            ...(l.iv ? { iv: l.iv } : {}),
          })),
        };
      },
      getScenario: () => ({ spot: getRefPrice(), shift: ivShiftPp, elapsed: nextNDays }),
      getAsOf: () => snap?.asOfDay || F.todayIST(),
      exportSaveRecord: () => R ? R.create(root.IWSMLab.snapshot(), { name: activeTradeName || 'Builder Strategy', notes: activeTradeNotes, asOf: snap?.asOfDay || F.todayIST() }) : null,
      savedRecords: () => Store.list().map(t => ({
        name: t.name,
        notes: t.notes,
        asOf: (t.createdAt || '').slice(0, 10) || F.todayIST(),
        state: {
          symbol: t.symbol, currency: 'INR', spot: t.currentSpot || t.entrySpot || 25000,
          lotSize: t.lotSize || 65, days: 14, iv: 15, step: 50, rate: 6.5, dividend: 0,
          legs: t.legs.map(l => ({ id: l.id, enabled: l.enabled, type: l.type, strike: l.strike || t.entrySpot || 25000, side: l.side, premium: l.entry, lots: l.lots, days: 14 })),
        },
      })),
      loadRecord: rec => {
        if (!rec?.state) return;
        const asOf = snap?.asOfDay || F.todayIST();
        legs = (rec.state.legs || []).map(l => ({
          id: l.id || uid('leg'),
          expiry: addDaysIso(asOf, l.days || 14),
          type: l.type, strike: l.type === 'FUT' ? 0 : l.strike, side: l.side, lots: l.lots,
          lotSize: rec.state.lotSize || snap?.lotSize || 65,
          entry: l.premium, current: l.premium, exit: 0, iv: l.iv || rec.state.iv || 15,
          enabled: l.enabled !== false, closed: false,
        }));
        activeTradeName = rec.name || 'Loaded Strategy';
        activeTradeNotes = rec.notes || '';
        renderAll();
      },
      loadSnapshot: rec => root.IWSMLab.loadRecord(rec),
    });

    // Register with unified 1-second live sync engine (non-overlapping, silent)
    if (root.IWSMLiveSync?.register) {
      root.IWSMLiveSync.register('builder', () => refreshMarks(true), {
        isVisible: () => !host.hidden && Boolean(snap),
      });
    }
    root.addEventListener('iwsm:live-api-changed', () => {
      if (snap && !host.hidden) refreshMarks(true).catch(() => {});
    });

    // Startup hydration (including cross-page handoffs from Market Analysis Portfolio / Heatmap)
    renderTemplates();
    (async () => {
      instruments = await F.loadInstruments();
      await Store.syncFromBackend();
      let pendingTradeId = '';
      let pendingSym = '';
      try {
        pendingTradeId = root.sessionStorage.getItem('iwsm_pending_builder_trade') || '';
        pendingSym = root.sessionStorage.getItem('iwsm_pending_builder_symbol') || '';
        if (pendingTradeId) root.sessionStorage.removeItem('iwsm_pending_builder_trade');
        if (pendingSym) root.sessionStorage.removeItem('iwsm_pending_builder_symbol');
      } catch {}
      const pendingTrade = pendingTradeId ? Store.get(pendingTradeId) : null;
      if (pendingTrade) {
        await loadPortfolioTrade(pendingTrade);
      } else if (pendingSym) {
        await switchSymbol(pendingSym, 'nse_fo', false);
      } else {
        await switchSymbol('NIFTY', 'nse_fo', false);
      }
    })();
  }

  root.OpstraBuilderInit = init;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
