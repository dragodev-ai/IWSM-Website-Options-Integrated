/* IWSM Opstra-Parity Options Portfolio & Options Archive
 * Exact Opstra Portfolio workflow: Real / Paper / Custom Portfolios & Archives,
 * Greeks in Decimals / Greeks in Rs scaling, Auto-Refresh & live mark Refresh,
 * Select All / Expand All / Collapse All, underlying filter pills, 8-column leg table,
 * Positional Greeks, Notes rich editor, Analyze Trade -> Builder handoff,
 * Move / Duplicate / Close / Archive / Restore / Delete with confirmation dialogs,
 * plus JSON Export/Import backup. Synced with localStorage & local FastAPI SQLite.
 */
(function (root) {
  'use strict';

  const E = root.IWSMStrategy;
  const F = root.IWSMOpstraFeed;
  const Store = root.IWSMOpstraPortfolioStore;

  if (!E || !F || !Store) return;

  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const numFixed = (x, d = 2) => Number.isFinite(x) ? Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '0.00';
  const numTrim = (x, d = 2) => Number.isFinite(x) ? Number(Number(x).toFixed(d)).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d }) : '0';
  const moneyPnl = (x, d = 2) => {
    if (!Number.isFinite(x)) return '₹ 0.00';
    if (Math.abs(x) < 0.005) return '₹ 0.00';
    const sign = x > 0 ? '+' : '-';
    return `₹ ${sign}${Number(Math.abs(x).toFixed(d)).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
  };
  const moneySummary = x => {
    if (!Number.isFinite(x) || Math.abs(x) < 0.005) return '₹ 0';
    const sign = x > 0 ? '+' : '-';
    const abs = Math.round(Math.abs(x) * 100) / 100;
    const hasDec = Math.abs(abs - Math.round(abs)) >= 0.005;
    return `₹ ${sign}${abs.toLocaleString('en-US', { minimumFractionDigits: hasDec ? 2 : 0, maximumFractionDigits: 2 })}`;
  };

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
  const legPnlNum = x => {
    if (!Number.isFinite(x) || Math.abs(x) < 0.005) return '0.00';
    return (x > 0 ? '+' : '-') + Math.abs(x).toFixed(2);
  };

  const BUCKET_LABELS = {
    real: 'Real Portfolio',
    paper: 'Paper Portfolio',
    custom: 'Custom Portfolio',
    real_archive: 'Real Archive',
    paper_archive: 'Paper Archive',
    custom_archive: 'Custom Archive',
  };

  function init() {
    const host = document.getElementById('opstra-portfolio');
    if (!host || host.dataset.opstraPortfolioMounted) return;
    host.dataset.opstraPortfolioMounted = 'true';

    // View state
    let mode = 'portfolio'; // 'portfolio' | 'archive'
    let activeBucket = 'paper'; // 'real' | 'paper' | 'custom' | 'real_archive' | 'paper_archive' | 'custom_archive'
    let symbolFilter = 'ALL';
    let greeksInDecimals = false;
    let greeksInRs = false;
    let autoRefresh = root.IWSMLiveSync ? root.IWSMLiveSync.isEnabled() : true;
    let autoRefreshTimer = null;
    let refreshing = false;
    let openMenu = null; // 'move' | 'archive' | null
    let activeNotesTradeId = null;
    let pendingConfirm = null; // { kind: 'delete' | 'close', ids: string[] }

    const selectedIds = new Set();
    const expandedIds = new Set();

    host.className = 'op-shell lab-view';
    host.innerHTML = `
      <div id="op-root">
        <div class="op-snackbar" id="op-snackbar" role="status" aria-live="polite" hidden></div>

        <!-- Top Header Row: Title + Greeks Checkboxes + Backup Controls -->
        <div class="op-header-row">
          <div class="op-title-group">
            <h2 class="op-title" id="op-title">Options Portfolio</h2>
            <label class="op-check-label">
              <input type="checkbox" id="op-greeks-dec">
              <span>Greeks in Decimals</span>
            </label>
            <label class="op-check-label">
              <input type="checkbox" id="op-greeks-rs">
              <span>Greeks in Rs</span>
            </label>
          </div>
          <div class="op-backup-group">
            <button type="button" class="op-subtle-btn" id="op-btn-export" title="Download all portfolios as JSON">Export JSON</button>
            <label class="op-subtle-btn op-import-lbl" title="Import portfolios from JSON">
              Import JSON
              <input type="file" id="op-input-import" accept=".json,application/json" hidden>
            </label>
          </div>
        </div>

        <!-- Bucket Tabs + Auto-Refresh + Strategy Builder + Refresh -->
        <div class="op-toolbar-row">
          <div class="op-bucket-tabs" id="op-bucket-tabs" role="tablist" aria-label="Portfolio buckets"></div>
          <div class="op-toolbar-actions">
            <label class="op-check-label op-autorefresh-lbl">
              <input type="checkbox" id="op-auto-refresh" checked>
              <span>Auto-Refresh (1s)</span>
            </label>
            <button type="button" class="op-btn op-btn-teal" id="op-btn-go-builder">STRATEGY BUILDER</button>
            <button type="button" class="op-btn op-btn-slate" id="op-btn-refresh">REFRESH</button>
          </div>
        </div>

        <!-- Main Portfolio Card -->
        <section class="op-card" aria-label="Portfolio positions">
          <!-- Control Strip -->
          <div class="op-control-strip">
            <div class="op-strip-left">
              <button type="button" class="op-link-btn op-link-dark" id="op-btn-select-all">SELECT ALL</button>
              <button type="button" class="op-link-btn op-link-accent" id="op-btn-expand-all">EXPAND ALL</button>
              <button type="button" class="op-link-btn op-link-accent" id="op-btn-collapse-all">COLLAPSE ALL</button>
            </div>
            <div class="op-strip-pnl">
              <span class="op-pnl-label">Portfolio P&amp;L</span>
              <strong class="op-pnl-value" id="op-top-pnl">₹ 0</strong>
            </div>
          </div>

          <!-- Dynamic Underlying Filter Pills -->
          <div class="op-symbol-bar" id="op-symbol-bar" role="group" aria-label="Filter by underlying" hidden></div>

          <!-- Trades Accordion List -->
          <div class="op-trades-list" id="op-trades-list"></div>

          <!-- Aggregate Greeks & Total P&L Bands -->
          <div class="op-footer-bands" id="op-footer-bands" hidden>
            <div class="op-greeks-band">
              <span>Portfolio Delta: <strong id="op-tot-delta">0.00</strong></span>
              <span>Theta: <strong id="op-tot-theta">0.00</strong></span>
              <span>Gamma: <strong id="op-tot-gamma">0.00</strong></span>
              <span>Vega: <strong id="op-tot-vega">0.00</strong></span>
            </div>
            <div class="op-total-band">
              <span class="op-pnl-label">Portfolio P&amp;L</span>
              <strong class="op-pnl-value" id="op-bot-pnl">₹ 0</strong>
            </div>
          </div>
        </section>

        <!-- Bottom Bulk Actions Bar -->
        <div class="op-bulk-bar" id="op-bulk-bar"></div>

        <!-- Notes Rich-Text Modal -->
        <div class="op-modal-backdrop" id="op-notes-backdrop" hidden>
          <div class="op-modal op-modal-notes" role="dialog" aria-modal="true" aria-labelledby="op-notes-title">
            <div class="op-modal-head">
              <h3 id="op-notes-title">Notes</h3>
              <button type="button" class="op-modal-x" id="op-notes-close" aria-label="Close">×</button>
            </div>
            <div class="op-notes-toolbar" role="toolbar" aria-label="Formatting">
              <button type="button" data-op-cmd="formatBlock" data-op-val="H2">H2</button>
              <button type="button" data-op-cmd="formatBlock" data-op-val="H3">H3</button>
              <button type="button" data-op-cmd="bold"><b>B</b></button>
              <button type="button" data-op-cmd="italic"><i>I</i></button>
              <button type="button" data-op-cmd="underline"><u>U</u></button>
              <button type="button" data-op-cmd="insertOrderedList">1.</button>
              <button type="button" data-op-cmd="insertUnorderedList">•</button>
              <button type="button" data-op-cmd="insertHorizontalRule">—</button>
              <button type="button" data-op-cmd="removeFormat">Tx</button>
            </div>
            <div class="op-modal-body">
              <div id="op-notes-editor" class="op-notes-editor" contenteditable="true" aria-label="Trade notes"></div>
            </div>
            <div class="op-modal-foot">
              <button type="button" class="op-btn op-btn-ghost" id="op-notes-cancel">CANCEL</button>
              <button type="button" class="op-btn op-btn-teal" id="op-notes-save">SAVE NOTES</button>
            </div>
          </div>
        </div>

        <!-- Confirmation Dialog Modal (Delete / Close) -->
        <div class="op-modal-backdrop" id="op-confirm-backdrop" hidden>
          <div class="op-modal op-modal-confirm" role="dialog" aria-modal="true" aria-labelledby="op-confirm-title">
            <div class="op-modal-head">
              <h3 id="op-confirm-title">Delete Trades</h3>
              <button type="button" class="op-modal-x" id="op-confirm-x" aria-label="Close">×</button>
            </div>
            <div class="op-modal-body">
              <p class="op-confirm-msg" id="op-confirm-msg">Are you sure, you want to delete the trades?</p>
            </div>
            <div class="op-modal-foot">
              <button type="button" class="op-btn op-btn-ghost" id="op-confirm-cancel">CANCEL</button>
              <button type="button" class="op-btn op-btn-danger" id="op-confirm-ok">DELETE TRADES</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const el = id => document.getElementById('op-' + id);

    let snackTimer = null;
    function toast(msg, kind = 'info') {
      const box = el('snackbar');
      if (!box) return;
      box.textContent = msg;
      box.dataset.kind = kind;
      box.hidden = false;
      clearTimeout(snackTimer);
      snackTimer = setTimeout(() => { box.hidden = true; }, 3200);
    }

    function formatLegTicker(trade, leg) {
      const exp = F.isoToOpstraExpiry(leg.expiry);
      if (leg.type === 'FUT') return `${trade.symbol} ${exp} FUTURES`;
      return `${trade.symbol} ${exp} ${leg.strike}${leg.type}`;
    }

    function computeLegMetrics(trade, leg) {
      const qty = leg.side * leg.lots * (leg.lotSize || trade.lotSize || 1);
      const exitNum = Number(leg.exit);
      const curNum = Number(leg.current);
      const entry = Number(leg.entry) || 0;
      const refExit = leg.closed
        ? (leg.exit !== undefined && leg.exit !== null && leg.exit !== '' && Number.isFinite(exitNum) ? exitNum : (Number.isFinite(curNum) ? curNum : entry))
        : (leg.current !== undefined && leg.current !== null && Number.isFinite(curNum) ? curNum : entry);
      const pnl = (refExit - entry) * qty;

      let rawDelta = 0, rawGamma = 0, rawTheta = 0, rawVega = 0;
      if (leg.enabled !== false && !leg.closed) {
        if (leg.type === 'FUT') {
          rawDelta = 1;
        } else {
          const spot = Number(trade.currentSpot) || Number(trade.entrySpot) || Number(leg.strike) || 0;
          const asOf = F.todayIST();
          const dte = F.dteBetween(asOf, leg.expiry);
          if (spot > 0 && dte > 0 && leg.strike > 0) {
            const iv = (Number(leg.iv) > 0 ? Number(leg.iv) : 15) / 100;
            const g = E.greeks(leg.type, spot, leg.strike, dte, iv, 0.065, 0, false);
            rawDelta = g.delta || 0;
            rawGamma = g.gamma || 0;
            rawTheta = g.theta || 0;
            rawVega = g.vega || 0;
          }
        }
      }

      const mult = greeksInRs
        ? leg.lots * (leg.lotSize || trade.lotSize || 1) * leg.side
        : greeksInDecimals
          ? leg.lots * leg.side
          : 100 * leg.lots * leg.side;

      return {
        qty,
        pnl,
        delta: rawDelta * mult,
        gamma: rawGamma * mult,
        theta: rawTheta * mult,
        vega: rawVega * mult,
      };
    }

    function computeTradeMetrics(trade) {
      let pnl = 0, delta = 0, gamma = 0, theta = 0, vega = 0;
      const legStats = (trade.legs || []).map(leg => {
        const st = computeLegMetrics(trade, leg);
        if (leg.enabled !== false) {
          pnl += st.pnl;
          delta += st.delta;
          gamma += st.gamma;
          theta += st.theta;
          vega += st.vega;
        }
        return st;
      });
      const openCount = (trade.legs || []).filter(l => !l.closed).length;
      return { pnl, delta, gamma, theta, vega, legStats, isOpen: openCount > 0 && trade.status !== 'closed' };
    }

    function getBucketTrades() {
      return Store.list().filter(t => t.portfolio === activeBucket);
    }

    function getVisibleTrades() {
      const bucketTrades = getBucketTrades();
      if (symbolFilter === 'ALL') return bucketTrades;
      return bucketTrades.filter(t => t.symbol === symbolFilter);
    }

    function renderBucketTabs() {
      el('title').textContent = mode === 'archive' ? 'Options Archive' : 'Options Portfolio';
      const tabs = mode === 'archive'
        ? [
            { id: 'real_archive', label: 'REAL ARCHIVE', cls: 'op-tab-real' },
            { id: 'paper_archive', label: 'PAPER ARCHIVE', cls: 'op-tab-paper' },
            { id: 'custom_archive', label: 'CUSTOM ARCHIVE', cls: 'op-tab-custom' },
          ]
        : [
            { id: 'real', label: 'REAL PORTFOLIO', cls: 'op-tab-real' },
            { id: 'paper', label: 'PAPER PORTFOLIO', cls: 'op-tab-paper' },
            { id: 'custom', label: 'CUSTOM PORTFOLIO', cls: 'op-tab-custom' },
          ];

      const counts = {};
      for (const t of Store.list()) counts[t.portfolio] = (counts[t.portfolio] || 0) + 1;

      el('bucket-tabs').innerHTML = tabs.map(t => {
        const active = activeBucket === t.id;
        const cnt = counts[t.id] || 0;
        return `<button type="button" class="op-bucket-btn ${t.cls}${active ? ' active' : ''}" data-bucket="${t.id}" role="tab" aria-selected="${active}">${t.label}${cnt ? ` <span class="op-bucket-cnt">${cnt}</span>` : ''}</button>`;
      }).join('');
    }

    function renderBulkBar() {
      const bar = el('bulk-bar');
      if (mode === 'archive') {
        bar.innerHTML = `
          <button type="button" class="op-btn op-btn-teal" id="op-bulk-to-portfolio">GO TO PORTFOLIO</button>
          <button type="button" class="op-btn op-btn-green" id="op-bulk-restore">RESTORE TO PORTFOLIO</button>
          <button type="button" class="op-btn op-btn-danger" id="op-bulk-delete">DELETE TRADES</button>
        `;
      } else {
        bar.innerHTML = `
          <div class="op-dropdown-wrap" id="op-move-wrap">
            <button type="button" class="op-btn op-btn-slate" id="op-bulk-move" aria-haspopup="menu" aria-expanded="${openMenu === 'move'}">MOVE TRADE(S) TO <span class="op-caret">▾</span></button>
            <div class="op-dropdown-menu" id="op-move-menu" role="menu" ${openMenu === 'move' ? '' : 'hidden'}>
              <button type="button" class="op-menu-item" data-move-target="real" role="menuitem"><span class="op-menu-ico op-ico-real">R</span>Real Portfolio</button>
              <button type="button" class="op-menu-item" data-move-target="paper" role="menuitem"><span class="op-menu-ico op-ico-paper">P</span>Paper Portfolio</button>
              <button type="button" class="op-menu-item" data-move-target="custom" role="menuitem"><span class="op-menu-ico op-ico-custom">C</span>Custom Portfolio</button>
            </div>
          </div>
          <button type="button" class="op-btn op-btn-green" id="op-bulk-duplicate">DUPLICATE TRADE</button>
          <button type="button" class="op-btn op-btn-danger" id="op-bulk-delete">DELETE TRADES</button>
          <button type="button" class="op-btn op-btn-amber" id="op-bulk-close">CLOSE TRADES</button>
          <button type="button" class="op-btn op-btn-teal" id="op-bulk-to-archives">GO TO ARCHIVES</button>
          <div class="op-dropdown-wrap" id="op-archive-wrap">
            <button type="button" class="op-btn op-btn-teal" id="op-bulk-archive" aria-haspopup="menu" aria-expanded="${openMenu === 'archive'}">ARCHIVE TRADE(S) TO <span class="op-caret">▾</span></button>
            <div class="op-dropdown-menu" id="op-archive-menu" role="menu" ${openMenu === 'archive' ? '' : 'hidden'}>
              <button type="button" class="op-menu-item" data-archive-target="real_archive" role="menuitem"><span class="op-menu-ico op-ico-real">R</span>Real Archive</button>
              <button type="button" class="op-menu-item" data-archive-target="paper_archive" role="menuitem"><span class="op-menu-ico op-ico-paper">P</span>Paper Archive</button>
              <button type="button" class="op-menu-item" data-archive-target="custom_archive" role="menuitem"><span class="op-menu-ico op-ico-custom">C</span>Custom Archive</button>
            </div>
          </div>
        `;
      }
    }

    function render() {
      renderBucketTabs();
      renderBulkBar();

      const bucketTrades = getBucketTrades();
      const uniqueSyms = [...new Set(bucketTrades.map(t => t.symbol))].sort();
      if (symbolFilter !== 'ALL' && !uniqueSyms.includes(symbolFilter)) symbolFilter = 'ALL';

      // Clean stale selections not in current bucket
      const validIds = new Set(bucketTrades.map(t => t.id));
      for (const id of [...selectedIds]) if (!validIds.has(id)) selectedIds.delete(id);

      const symBar = el('symbol-bar');
      if (uniqueSyms.length > 0) {
        symBar.hidden = false;
        symBar.innerHTML = uniqueSyms.map(sym =>
          `<button type="button" class="op-sym-pill${symbolFilter === sym ? ' active' : ''}" data-sym="${esc(sym)}">${esc(sym)}</button>`
        ).join('') + `<button type="button" class="op-sym-pill op-sym-all${symbolFilter === 'ALL' ? ' active' : ''}" data-sym="ALL">ALL</button>`;
      } else {
        symBar.hidden = true;
        symBar.innerHTML = '';
      }

      const visible = getVisibleTrades();
      const allSelected = visible.length > 0 && visible.every(t => selectedIds.has(t.id));
      el('btn-select-all').textContent = allSelected ? 'UNSELECT ALL' : 'SELECT ALL';

      let totPnl = 0, totDelta = 0, totTheta = 0, totGamma = 0, totVega = 0;

      if (!visible.length) {
        el('trades-list').innerHTML = `
          <div class="op-empty-state">
            <p class="op-empty-title">You have no trades in your ${esc(BUCKET_LABELS[activeBucket] || 'Portfolio')}</p>
            <p class="op-empty-sub">Add some trades using</p>
            <button type="button" class="op-btn op-btn-teal" data-op-empty-builder>STRATEGY BUILDER</button>
          </div>
        `;
        el('footer-bands').hidden = true;
      } else {
        const html = visible.map(trade => {
          const m = computeTradeMetrics(trade);
          totPnl += m.pnl;
          totDelta += m.delta;
          totTheta += m.theta;
          totGamma += m.gamma;
          totVega += m.vega;

          const checked = selectedIds.has(trade.id);
          const expanded = expandedIds.has(trade.id);
          const spot = Number(trade.currentSpot) || Number(trade.entrySpot) || 0;
          const pct = Number(trade.spotChangePct) || 0;
          const spotCls = pct < 0 ? 'op-neg' : 'op-pos';
          const pnlCls = m.pnl < -0.005 ? 'op-neg' : m.pnl > 0.005 ? 'op-pos' : 'op-neu';
          const dotCls = m.isOpen ? 'op-dot-open' : 'op-dot-closed';
          const dotTitle = m.isOpen ? 'Open position' : 'Closed position';

          let bodyHtml = '';
          if (expanded) {
            const rowsHtml = (trade.legs || []).map((leg, idx) => {
              const st = m.legStats[idx];
              const isBuy = leg.side > 0;
              const lPnlCls = st.pnl < -0.005 ? 'op-neg' : st.pnl > 0.005 ? 'op-pos' : 'op-neu';
              const lDotCls = leg.closed ? 'op-dot-closed' : 'op-dot-open';
              const exitVal = leg.closed
                ? numTrim(leg.exit !== undefined && leg.exit !== null && Number.isFinite(Number(leg.exit)) ? Number(leg.exit) : (Number(leg.current) || 0), 2)
                : '—';
              return `
                <tr class="${leg.enabled === false ? 'op-leg-disabled' : ''}">
                  <td class="op-td-ticker">${esc(formatLegTicker(trade, leg))}</td>
                  <td><span class="op-type-badge ${isBuy ? 'op-badge-buy' : 'op-badge-sell'}">${isBuy ? 'Buy' : 'Sell'}</span></td>
                  <td class="op-num">${st.qty}</td>
                  <td class="op-num">${numTrim(leg.entry, 2)}</td>
                  <td class="op-num">${numTrim(leg.current, 2)}</td>
                  <td class="op-num">${exitVal}</td>
                  <td class="op-num ${lPnlCls}">${legPnlNum(st.pnl)}</td>
                  <td><span class="op-status-dot ${lDotCls}" title="${leg.closed ? 'Closed' : 'Open'}"></span></td>
                </tr>
              `;
            }).join('');

            bodyHtml = `
              <div class="op-trade-body">
                <div class="op-leg-card">
                  <div class="op-leg-table-wrap">
                    <table class="op-leg-table" aria-label="Legs for ${esc(trade.name)}">
                      <thead>
                        <tr>
                          <th scope="col">Ticker</th>
                          <th scope="col">Trade Type</th>
                          <th scope="col">Qty</th>
                          <th scope="col">Entry Price</th>
                          <th scope="col">Current Price</th>
                          <th scope="col">Exit Price</th>
                          <th scope="col">P&amp;L</th>
                          <th scope="col">Status</th>
                        </tr>
                      </thead>
                      <tbody>${rowsHtml}</tbody>
                      <tfoot>
                        <tr class="op-greeks-foot-row">
                          <td class="op-foot-lbl">Positional Greeks</td>
                          <td>Delta: <strong>${numFixed(m.delta, 2)}</strong></td>
                          <td>Theta: <strong>${numFixed(m.theta, 2)}</strong></td>
                          <td>Gamma: <strong>${numFixed(m.gamma, 2)}</strong></td>
                          <td>Vega: <strong>${numFixed(m.vega, 2)}</strong></td>
                          <td class="op-foot-lbl">Trade P&amp;L</td>
                          <td class="op-num ${pnlCls}"><strong>${moneyPnl(m.pnl, 2)}</strong></td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
                <div class="op-trade-actions">
                  <div class="op-trade-meta-left">
                    <button type="button" class="op-trash-btn" data-op-delete-one="${esc(trade.id)}" title="Delete trade" aria-label="Delete ${esc(trade.name)}">
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
                    </button>
                    <span class="op-created-at">Created At: ${esc(F.formatStampDDMMMYYYY(trade.createdAt || ''))}</span>
                  </div>
                  <div class="op-trade-meta-right">
                    <button type="button" class="op-btn op-btn-teal op-btn-sm" data-op-notes="${esc(trade.id)}">NOTES${trade.notes ? ' •' : ''}</button>
                    <button type="button" class="op-btn op-btn-dark op-btn-sm" data-op-analyze="${esc(trade.id)}">ANALYZE TRADE</button>
                  </div>
                </div>
              </div>
            `;
          }

          return `
            <article class="op-trade-row${expanded ? ' expanded' : ''}" data-trade-id="${esc(trade.id)}">
              <div class="op-trade-header" data-op-toggle="${esc(trade.id)}" role="button" tabindex="0" aria-expanded="${expanded}">
                <label class="op-row-check-wrap" data-op-stop>
                  <input type="checkbox" class="op-row-check" data-op-select="${esc(trade.id)}" ${checked ? 'checked' : ''} aria-label="Select ${esc(trade.name)}">
                </label>
                <div class="op-col-sym">
                  <strong>${esc(trade.symbol)}</strong>
                  <span>${esc(F.formatStampDDMMMYYYY(trade.createdAt || ''))}</span>
                </div>
                <div class="op-col-spot ${spotCls}">
                  ${spot > 0 ? `${numTrim(spot, 2)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)` : '—'}
                </div>
                <div class="op-col-name">${esc(trade.name)}</div>
                <div class="op-col-status">
                  <span class="op-status-dot ${dotCls}" title="${dotTitle}"></span>
                </div>
                <div class="op-col-pnl ${pnlCls}">${moneyPnl(m.pnl, 2)}</div>
                <div class="op-col-chev" aria-hidden="true">${expanded ? '⌃' : '⌄'}</div>
              </div>
              ${bodyHtml}
            </article>
          `;
        }).join('');

        el('trades-list').innerHTML = html;
        el('footer-bands').hidden = false;
      }

      const pnlClsTot = totPnl < -0.005 ? 'op-neg' : totPnl > 0.005 ? 'op-pos' : 'op-neu';
      const topPnlEl = el('top-pnl');
      const botPnlEl = el('bot-pnl');
      topPnlEl.textContent = moneySummary(totPnl);
      topPnlEl.className = 'op-pnl-value ' + pnlClsTot;
      botPnlEl.textContent = moneySummary(totPnl);
      botPnlEl.className = 'op-pnl-value ' + pnlClsTot;

      el('tot-delta').textContent = numFixed(totDelta, 2);
      el('tot-theta').textContent = numFixed(totTheta, 2);
      el('tot-gamma').textContent = numFixed(totGamma, 2);
      el('tot-vega').textContent = numFixed(totVega, 2);
    }

    async function refreshAllQuotes(force = true, quiet = false) {
      if (refreshing) return;
      const all = Store.list();
      const openTrades = all.filter(t => t.status !== 'closed' && (t.legs || []).some(l => !l.closed));
      if (!openTrades.length) {
        if (!quiet) toast('Portfolio quotes are up to date.');
        return;
      }
      refreshing = true;
      const btn = el('btn-refresh');
      if (btn && !quiet) { btn.disabled = true; btn.textContent = 'REFRESHING…'; }
      try {
        // Preload unique symbols once
        const symPairs = new Map();
        for (const t of openTrades) symPairs.set(`${t.exchange}|${t.symbol}`, { symbol: t.symbol, exchange: t.exchange });
        await Promise.all([...symPairs.values()].map(p => F.loadSymbolSnapshot(p.symbol, p.exchange, force).catch(() => null)));

        let updatedCount = 0;
        for (const trade of openTrades) {
          let changed = false;
          const nextLegs = [];
          let latestSpot = trade.currentSpot;
          let latestPct = trade.spotChangePct;
          for (const leg of trade.legs) {
            if (leg.closed) { nextLegs.push(leg); continue; }
            const mark = await F.lookupLegMark(trade.symbol, trade.exchange, leg, false);
            if (mark) {
              if (mark.spot > 0) latestSpot = mark.spot;
              if (Number.isFinite(mark.spotChangePct)) latestPct = mark.spotChangePct;
              if (Number.isFinite(mark.price) && Math.abs(mark.price - (leg.current ?? leg.entry)) > 0.001) {
                changed = true;
              }
              nextLegs.push({
                ...leg,
                current: Number.isFinite(mark.price) ? Number(mark.price.toFixed(2)) : leg.current,
                iv: Number.isFinite(mark.iv) && mark.iv > 0 ? Number(mark.iv.toFixed(2)) : leg.iv,
              });
            } else {
              nextLegs.push(leg);
            }
          }
          if (changed || Math.abs((latestSpot || 0) - (trade.currentSpot || 0)) > 0.005) {
            Store.save({ ...trade, currentSpot: latestSpot, spotChangePct: latestPct, legs: nextLegs });
            updatedCount++;
          }
        }
        const modalOpen = (el('notes-backdrop') && !el('notes-backdrop').hidden) || (el('confirm-backdrop') && !el('confirm-backdrop').hidden);
        const ae = document.activeElement;
        const typing = ae && host.contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName);
        if (!quiet || (updatedCount > 0 && !modalOpen && !typing)) {
          render();
        }
        if (!quiet) toast(updatedCount ? `Refreshed live quotes for ${updatedCount} strategy(s).` : 'Quotes refreshed.');
        return { updatedCount, skipped: quiet && updatedCount === 0 && !force };
      } catch {
        if (!quiet) toast('Could not refresh some quotes.', 'warn');
      } finally {
        refreshing = false;
        if (btn && !quiet) { btn.disabled = false; btn.textContent = 'REFRESH'; }
      }
    }

    function openNotesModal(tradeId) {
      const trade = Store.get(tradeId);
      if (!trade) return;
      activeNotesTradeId = trade.id;
      el('notes-title').textContent = `Notes — ${trade.name}`;
      el('notes-editor').innerHTML = trade.notes
        ? (/<[a-z][\s\S]*>/i.test(trade.notes) ? sanitizeNotesHtml(trade.notes) : esc(trade.notes).replace(/\n/g, '<br>'))
        : '';
      el('notes-backdrop').hidden = false;
      el('notes-editor').focus();
    }

    function closeNotesModal() {
      activeNotesTradeId = null;
      el('notes-backdrop').hidden = true;
    }

    function openConfirmModal(kind, ids) {
      if (!ids.length) {
        toast('Select at least one trade first.', 'warn');
        return;
      }
      pendingConfirm = { kind, ids };
      if (kind === 'delete') {
        el('confirm-title').textContent = 'Delete Trades';
        el('confirm-msg').textContent = 'Are you sure, you want to delete the trades?';
        el('confirm-ok').textContent = 'DELETE TRADES';
        el('confirm-ok').className = 'op-btn op-btn-danger';
      } else {
        el('confirm-title').textContent = 'Close Trades';
        el('confirm-msg').textContent = `Close ${ids.length} selected trade(s) at current market prices?`;
        el('confirm-ok').textContent = 'CLOSE TRADES';
        el('confirm-ok').className = 'op-btn op-btn-amber';
      }
      el('confirm-backdrop').hidden = false;
    }

    function closeConfirmModal() {
      pendingConfirm = null;
      el('confirm-backdrop').hidden = true;
    }

    function requireSelected() {
      const ids = getVisibleTrades().filter(t => selectedIds.has(t.id)).map(t => t.id);
      if (!ids.length) {
        toast('Select at least one trade first.', 'warn');
        return null;
      }
      return ids;
    }

    function switchToBuilder() {
      const b = document.getElementById('builder-start');
      if (b) {
        root.location.hash = 'builder-start';
        b.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        root.location.href = 'strategy-builder.html#builder-start';
      }
    }

    // === Event Listeners ===
    function syncGreeksChecks() {
      const dEl = el('greeks-dec'), rEl = el('greeks-rs');
      if (dEl) { dEl.checked = greeksInDecimals; dEl.disabled = greeksInRs; dEl.closest('label')?.classList.toggle('is-disabled', greeksInRs); }
      if (rEl) { rEl.checked = greeksInRs; rEl.disabled = greeksInDecimals; rEl.closest('label')?.classList.toggle('is-disabled', greeksInDecimals); }
    }
    el('greeks-dec').onchange = e => {
      greeksInDecimals = e.target.checked;
      if (greeksInDecimals) greeksInRs = false;
      syncGreeksChecks();
      render();
    };
    el('greeks-rs').onchange = e => {
      greeksInRs = e.target.checked;
      if (greeksInRs) greeksInDecimals = false;
      syncGreeksChecks();
      render();
    };

    const arBox = el('auto-refresh');
    if (arBox) arBox.checked = autoRefresh;
    root.addEventListener('iwsm:live-sync-toggled', ev => {
      const nextEn = Boolean(ev?.detail?.enabled);
      autoRefresh = nextEn;
      if (arBox) arBox.checked = nextEn;
    });
    if (arBox) arBox.onchange = e => {
      autoRefresh = e.target.checked;
      clearInterval(autoRefreshTimer);
      autoRefreshTimer = null;
      if (autoRefresh) {
        if (root.IWSMLiveSync?.setEnabled) {
          root.IWSMLiveSync.setEnabled(true);
        } else {
          refreshAllQuotes(true, true);
          autoRefreshTimer = setInterval(() => {
            if (!host.hidden && !document.hidden) refreshAllQuotes(true, true);
          }, 1000);
        }
        toast('Auto-Refresh enabled (every 1s).');
      } else {
        if (root.IWSMLiveSync?.setEnabled) {
          root.IWSMLiveSync.setEnabled(false);
        }
        toast('Auto-Refresh paused.');
      }
    };

    el('btn-go-builder').onclick = switchToBuilder;
    el('btn-refresh').onclick = () => refreshAllQuotes(true, false);

    el('btn-export').onclick = () => {
      const blob = new Blob([Store.exportJson()], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `iwsm-options-portfolio-${F.todayIST()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Exported portfolio JSON backup.');
    };

    el('input-import').onchange = async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const count = Store.importJson(await file.text());
        render();
        toast(`Imported trades cleanly (${count} total in portfolio).`);
      } catch (err) {
        toast('Import failed: ' + err.message, 'warn');
      } finally {
        e.target.value = '';
      }
    };

    el('bucket-tabs').onclick = e => {
      const btn = e.target.closest('[data-bucket]');
      if (!btn) return;
      activeBucket = btn.dataset.bucket;
      symbolFilter = 'ALL';
      selectedIds.clear();
      openMenu = null;
      render();
    };

    el('symbol-bar').onclick = e => {
      const btn = e.target.closest('[data-sym]');
      if (!btn) return;
      symbolFilter = btn.dataset.sym;
      render();
    };

    el('btn-select-all').onclick = () => {
      const visible = getVisibleTrades();
      const allSelected = visible.length > 0 && visible.every(t => selectedIds.has(t.id));
      if (allSelected) visible.forEach(t => selectedIds.delete(t.id));
      else visible.forEach(t => selectedIds.add(t.id));
      render();
    };

    el('btn-expand-all').onclick = () => {
      getVisibleTrades().forEach(t => expandedIds.add(t.id));
      render();
    };

    el('btn-collapse-all').onclick = () => {
      expandedIds.clear();
      render();
    };

    el('trades-list').onclick = e => {
      if (e.target.closest('[data-op-empty-builder]')) {
        switchToBuilder();
        return;
      }
      const delOne = e.target.closest('[data-op-delete-one]');
      if (delOne) {
        openConfirmModal('delete', [delOne.dataset.opDeleteOne]);
        return;
      }
      const notesBtn = e.target.closest('[data-op-notes]');
      if (notesBtn) {
        openNotesModal(notesBtn.dataset.opNotes);
        return;
      }
      const analyzeBtn = e.target.closest('[data-op-analyze]');
      if (analyzeBtn) {
        const trade = Store.get(analyzeBtn.dataset.opAnalyze);
        if (trade && root.IWSMOpstraBuilder?.loadPortfolioTrade) {
          root.IWSMOpstraBuilder.loadPortfolioTrade(trade);
        } else if (trade) {
          try { root.sessionStorage.setItem('iwsm_pending_builder_trade', trade.id); } catch {}
          root.location.href = 'strategy-builder.html#builder-start';
        }
        return;
      }
      if (e.target.closest('[data-op-stop]')) return;
      const toggle = e.target.closest('[data-op-toggle]');
      if (toggle) {
        const id = toggle.dataset.opToggle;
        if (expandedIds.has(id)) expandedIds.delete(id);
        else expandedIds.add(id);
        render();
      }
    };

    el('trades-list').onkeydown = e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const toggle = e.target.closest('[data-op-toggle]');
      if (!toggle || e.target.matches('input, button')) return;
      e.preventDefault();
      const id = toggle.dataset.opToggle;
      if (expandedIds.has(id)) expandedIds.delete(id);
      else expandedIds.add(id);
      render();
    };

    el('trades-list').onchange = e => {
      const cb = e.target.closest('[data-op-select]');
      if (!cb) return;
      const id = cb.dataset.opSelect;
      if (cb.checked) selectedIds.add(id);
      else selectedIds.delete(id);
      render();
    };

    el('bulk-bar').onclick = e => {
      if (e.target.closest('#op-bulk-move')) {
        e.stopPropagation();
        openMenu = openMenu === 'move' ? null : 'move';
        renderBulkBar();
        return;
      }
      if (e.target.closest('#op-bulk-archive')) {
        e.stopPropagation();
        openMenu = openMenu === 'archive' ? null : 'archive';
        renderBulkBar();
        return;
      }
      const moveTarget = e.target.closest('[data-move-target]');
      if (moveTarget) {
        openMenu = null;
        const ids = requireSelected();
        if (!ids) { renderBulkBar(); return; }
        const dest = moveTarget.dataset.moveTarget;
        Store.bulk('move', ids, dest);
        selectedIds.clear();
        render();
        toast(`Moved ${ids.length} trade(s) to ${BUCKET_LABELS[dest]}.`);
        return;
      }
      const archTarget = e.target.closest('[data-archive-target]');
      if (archTarget) {
        openMenu = null;
        const ids = requireSelected();
        if (!ids) { renderBulkBar(); return; }
        const dest = archTarget.dataset.archiveTarget;
        Store.bulk('archive', ids, dest);
        selectedIds.clear();
        render();
        toast(`Archived ${ids.length} trade(s) to ${BUCKET_LABELS[dest]}.`);
        return;
      }
      if (e.target.closest('#op-bulk-duplicate')) {
        const ids = requireSelected();
        if (!ids) return;
        Store.bulk('duplicate', ids);
        selectedIds.clear();
        render();
        toast('Trade Duplicated');
        return;
      }
      if (e.target.closest('#op-bulk-delete')) {
        const ids = requireSelected();
        if (!ids) return;
        openConfirmModal('delete', ids);
        return;
      }
      if (e.target.closest('#op-bulk-close')) {
        const ids = requireSelected();
        if (!ids) return;
        openConfirmModal('close', ids);
        return;
      }
      if (e.target.closest('#op-bulk-to-archives')) {
        mode = 'archive';
        activeBucket = Store.ARCHIVE_FOR[activeBucket] || 'paper_archive';
        symbolFilter = 'ALL';
        selectedIds.clear();
        openMenu = null;
        render();
        return;
      }
      if (e.target.closest('#op-bulk-to-portfolio')) {
        mode = 'portfolio';
        activeBucket = Store.RESTORE_FOR[activeBucket] || 'paper';
        symbolFilter = 'ALL';
        selectedIds.clear();
        openMenu = null;
        render();
        return;
      }
      if (e.target.closest('#op-bulk-restore')) {
        const ids = requireSelected();
        if (!ids) return;
        Store.bulk('unarchive', ids);
        selectedIds.clear();
        render();
        toast(`Restored ${ids.length} trade(s) to Portfolio.`);
      }
    };

    // Notes modal events
    host.querySelectorAll('[data-op-cmd]').forEach(btn => {
      btn.onclick = () => {
        el('notes-editor').focus();
        try { document.execCommand(btn.dataset.opCmd, false, btn.dataset.opVal || null); } catch {}
      };
    });
    el('notes-close').onclick = closeNotesModal;
    el('notes-cancel').onclick = closeNotesModal;
    el('notes-save').onclick = () => {
      if (activeNotesTradeId) {
        const ed = el('notes-editor');
        const plain = (ed.innerText || '').trim();
        Store.updateNotes(activeNotesTradeId, plain ? sanitizeNotesHtml(ed.innerHTML) : '');
        toast('Notes saved.');
      }
      closeNotesModal();
      render();
    };
    el('notes-backdrop').onclick = e => { if (e.target === el('notes-backdrop')) closeNotesModal(); };

    // Confirmation modal events
    el('confirm-x').onclick = closeConfirmModal;
    el('confirm-cancel').onclick = closeConfirmModal;
    el('confirm-ok').onclick = () => {
      if (pendingConfirm) {
        const { kind, ids } = pendingConfirm;
        Store.bulk(kind, ids);
        ids.forEach(id => { selectedIds.delete(id); expandedIds.delete(id); });
        toast(kind === 'delete' ? `Deleted ${ids.length} trade(s).` : `Closed ${ids.length} trade(s).`);
      }
      closeConfirmModal();
      render();
    };
    el('confirm-backdrop').onclick = e => { if (e.target === el('confirm-backdrop')) closeConfirmModal(); };

    // Close open bulk dropdowns & modals on outside click / Escape
    document.addEventListener('click', e => {
      if (openMenu && !el('bulk-bar')?.contains(e.target)) {
        openMenu = null;
        renderBulkBar();
      }
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (el('confirm-backdrop') && !el('confirm-backdrop').hidden) { closeConfirmModal(); return; }
      if (el('notes-backdrop') && !el('notes-backdrop').hidden) { closeNotesModal(); return; }
      if (openMenu) { openMenu = null; renderBulkBar(); }
    });

    // React whenever Builder saves or another tab updates portfolio
    root.addEventListener('iwsm:opstra-portfolio-changed', () => render());

    // When switching hash to #opstra-portfolio (or empty hash on dedicated market-analysis.html), pick active bucket & refresh marks
    function onPortfolioActivated() {
      const h = root.location.hash;
      const isDefaultOnPage = !h && !document.getElementById('builder-start');
      if (!isDefaultOnPage && h !== '#opstra-portfolio' && h !== '#portfolio') return;
      try {
        const pendingBucket = root.sessionStorage.getItem('iwsm_pending_portfolio_bucket');
        if (pendingBucket && Store.VALID_BUCKETS.has(pendingBucket)) {
          mode = pendingBucket.endsWith('_archive') ? 'archive' : 'portfolio';
          activeBucket = pendingBucket;
          root.sessionStorage.removeItem('iwsm_pending_portfolio_bucket');
        }
      } catch {}
      const all = Store.list();
      if (mode === 'portfolio' && !all.some(t => t.portfolio === activeBucket)) {
        for (const b of ['paper', 'real', 'custom']) {
          if (all.some(t => t.portfolio === b)) { activeBucket = b; break; }
        }
      }
      render();
      refreshAllQuotes(false, true);
    }
    root.addEventListener('hashchange', onPortfolioActivated);
    root.addEventListener('iwsm:live-api-changed', () => {
      Store.syncFromBackend().then(() => {
        render();
        if (!host.hidden) refreshAllQuotes(true, true);
      });
    });
    if (root.IWSMLiveSync?.register) {
      root.IWSMLiveSync.register('portfolio', () => refreshAllQuotes(true, true), {
        isVisible: () => !host.hidden && autoRefresh,
      });
    }

    root.IWSMOpstraPortfolio = {
      openBucket(bucket) {
        if (bucket && Store.VALID_BUCKETS.has(bucket)) {
          mode = bucket.endsWith('_archive') ? 'archive' : 'portfolio';
          activeBucket = bucket;
          symbolFilter = 'ALL';
        }
        render();
      },
      refresh: () => refreshAllQuotes(true, false),
      render,
    };

    // Initial render & backend sync
    onPortfolioActivated();
    Store.syncFromBackend().then(() => {
      onPortfolioActivated();
    });
  }

  root.OpstraPortfolioInit = init;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
