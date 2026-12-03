/* IWSM Options Simulator shell — Exact Opstra layout, interactive date calendars & inline strategy cards, styled in IWSM Light & Dark website theme. */
(function (root) {
  'use strict';

  function init() {
    const host = document.getElementById('options-simulator');
    if (!host || host.dataset.replayMounted) return;

    host.innerHTML = `
      <div id="opstra-simulator-root">
        <!-- Top Header (Exact Opstra: Title + 3 Action Buttons ONLY) -->
        <header class="opstra-top-header">
          <h1 class="opstra-main-title">Options Simulator</h1>
          <div class="opstra-top-actions">
            <button type="button" class="opstra-btn-navy" id="opstra-btn-new">+ NEW SIMULATION</button>
            <button type="button" class="opstra-btn-navy" id="opstra-btn-simulations">↻ SIMULATIONS</button>
            <button type="button" class="opstra-btn-navy" id="opstra-btn-liquidity">LIQUIDITY GUIDELINES</button>
          </div>
        </header>

        <!-- Transient status / liquidity notice (hidden when idle) -->
        <p class="opstra-status" id="opstra-status" role="status" aria-live="polite" hidden></p>

        <!-- Card 1: Underlying Combobox, 5 Info Pills & 2 Opstra Calendar Date Pickers -->
        <section class="opstra-meta-strip" aria-label="Underlying and Simulation Dates">
          <div class="opstra-meta-top">
            <div class="opstra-combobox" id="opstra-combobox">
              <div class="opstra-combo-input-wrap">
                <input
                  type="text"
                  id="opstra-symbol-search"
                  class="opstra-symbol-input"
                  value="NIFTY"
                  placeholder="Search index or stock (e.g. NIFTY, Infosys, RELIANCE)"
                  aria-label="Select Index/Stock"
                  aria-autocomplete="list"
                  aria-controls="opstra-search-matches"
                  aria-expanded="false"
                  autocomplete="off"
                >
                <button type="button" class="opstra-combo-caret" id="opstra-symbol-caret" aria-label="Show instrument list" tabindex="-1">▾</button>
              </div>
              <select id="opstra-symbol-select" class="opstra-symbol-select-native" aria-hidden="true" tabindex="-1" hidden>
                <option value="nse_fo|NIFTY" selected>NIFTY</option>
              </select>
              <div id="opstra-search-matches" class="opstra-combo-dropdown" role="listbox" aria-label="F&amp;O instruments" hidden></div>
              <span class="opstra-helper-text">Select Index/Stock</span>
            </div>
          </div>

          <div class="opstra-meta-bottom">
            <div class="opstra-badges-row" aria-label="Underlying market summary">
              <span class="opstra-badge opstra-badge-spot">Spot Price: <strong id="opstra-val-spot">—</strong></span>
              <span class="opstra-badge opstra-badge-future">Futures Price: <strong id="opstra-val-future">—</strong></span>
              <span class="opstra-badge opstra-badge-lot">Lot Size: <strong id="opstra-val-lot">—</strong></span>
              <span class="opstra-badge opstra-badge-iv">IV: <strong id="opstra-val-iv">—</strong></span>
              <button type="button" class="opstra-badge-btn" id="opstra-btn-iv-chart">NIFTY IV Chart</button>
            </div>

            <div class="opstra-dates-block">
              <div class="opstra-date-field" id="opstra-start-date-wrap">
                <span class="opstra-date-top-label">Date</span>
                <input
                  type="text"
                  class="opstra-date-input"
                  id="opstra-start-date"
                  placeholder="DD-MM-YYYY"
                  aria-label="Select Start Date"
                  aria-haspopup="dialog"
                  aria-expanded="false"
                  autocomplete="off"
                >
                <div class="opstra-cal-popover" id="opstra-start-cal" role="dialog" aria-label="Start Date Calendar" hidden></div>
                <span class="opstra-helper-text">Select Start Date</span>
              </div>
              <div class="opstra-date-field" id="opstra-payoff-date-wrap">
                <span class="opstra-date-top-label">Date</span>
                <input
                  type="text"
                  class="opstra-date-input"
                  id="opstra-payoff-date"
                  placeholder="DD-MM-YYYY"
                  aria-label="Select Pay-off Date"
                  aria-haspopup="dialog"
                  aria-expanded="false"
                  autocomplete="off"
                >
                <div class="opstra-cal-popover opstra-cal-align-right" id="opstra-payoff-cal" role="dialog" aria-label="Pay-off Date Calendar" hidden></div>
                <span class="opstra-helper-text">Select Pay-off Date</span>
              </div>
            </div>
          </div>
        </section>

        <!-- Card 2: Expiry, Record Simulation & 13-Control Playback Toolbar -->
        <section class="opstra-controls-section" aria-label="Expiry and Playback Controls">
          <div class="opstra-expiry-row">
            <div class="opstra-expiry-field">
              <select id="opstra-expiry-select" class="opstra-expiry-select" aria-label="Select Expiry">
                <option value="">Loading…</option>
              </select>
              <span class="opstra-helper-text">Select Expiry</span>
            </div>

            <button type="button" id="opstra-btn-record" class="opstra-btn-record" aria-pressed="false">
              <span class="opstra-dot-red">●</span> RECORD SIMULATION
            </button>
          </div>

          <div class="opstra-playback-bar">
            <div class="opstra-playback-group" role="group" aria-label="Step backward">
              <button type="button" class="opstra-btn-step-back" data-mins="-1440">1 DAY &lt;</button>
              <button type="button" class="opstra-btn-step-back" data-mins="-30">30 MIN ←</button>
              <button type="button" class="opstra-btn-step-back" data-mins="-15">15 MIN ←</button>
              <button type="button" class="opstra-btn-step-back" data-mins="-5">5 MIN ←</button>
              <button type="button" class="opstra-btn-step-back" data-mins="-1">1 MIN ←</button>
            </div>

            <div class="opstra-playback-group opstra-playback-center" role="group" aria-label="Playback speed and transport">
              <div class="opstra-select-with-sub">
                <select id="opstra-timeframe" aria-label="Timeframe">
                  <option value="1">1 Min</option>
                  <option value="5" selected>5 Min</option>
                  <option value="15">15 Min</option>
                  <option value="30">30 Min</option>
                  <option value="1440">1 Day</option>
                </select>
                <small>Timeframe</small>
              </div>

              <div class="opstra-select-with-sub">
                <select id="opstra-speed" aria-label="Playback Speed">
                  <option value="1000">1 sec</option>
                  <option value="3000" selected>3 sec</option>
                  <option value="5000">5 sec</option>
                </select>
                <small>Speed</small>
              </div>

              <button type="button" id="opstra-btn-play" class="opstra-btn-play" aria-pressed="false">▶ PLAY</button>
            </div>

            <div class="opstra-playback-group" role="group" aria-label="Step forward">
              <button type="button" class="opstra-btn-step-fwd opstra-step-1m" data-mins="1">→ 1 MIN</button>
              <button type="button" class="opstra-btn-step-fwd opstra-step-5m" data-mins="5">→ 5 MIN</button>
              <button type="button" class="opstra-btn-step-fwd opstra-step-15m" data-mins="15">→ 15 MIN</button>
              <button type="button" class="opstra-btn-step-fwd opstra-step-30m" data-mins="30">→ 30 MIN</button>
              <button type="button" class="opstra-btn-step-fwd opstra-step-1d" data-mins="1440">&gt; 1 DAY</button>
            </div>
          </div>
        </section>

        <!-- Sub-Bar: Centered Clock + Right Strategies & Get Option Chain -->
        <div class="opstra-clock-row">
          <div class="opstra-clock-spacer" aria-hidden="true"></div>
          <div class="opstra-sim-clock" id="opstra-sim-clock">Loading…</div>
          <div class="opstra-clock-actions">
            <button type="button" class="opstra-btn-navy" id="opstra-btn-strategies" aria-expanded="false">STRATEGIES</button>
            <button type="button" class="opstra-btn-navy" id="opstra-btn-get-chain" aria-expanded="true">GET OPTION CHAIN</button>
          </div>
        </div>

        <!-- Inline Expandable Strategies Panel (Exact Opstra: Bullish / Bearish / Non-Directional + SVG Payoff Cards) -->
        <section class="opstra-strat-panel" id="opstra-strategies-panel" aria-label="Predefined Option Strategies" hidden>
          <div class="opstra-strat-cats" id="opstra-strat-cats" role="tablist" aria-label="Strategy outlook">
            <button type="button" class="opstra-strat-cat opstra-cat-bull active" data-outlook="Bullish" role="tab" aria-selected="true">BULLISH</button>
            <button type="button" class="opstra-strat-cat opstra-cat-bear" data-outlook="Bearish" role="tab" aria-selected="false">BEARISH</button>
            <button type="button" class="opstra-strat-cat opstra-cat-neutral" data-outlook="Neutral" role="tab" aria-selected="false">NON-DIRECTIONAL</button>
          </div>
          <div class="opstra-strat-cards" id="opstra-strat-cards"></div>
        </section>

        <!-- Middle Section: Strategy Positions & Payoff / Greeks / P&L (Hidden until >= 1 position exists) -->
        <div class="opstra-middle-section" id="opstra-middle-section" hidden>
          <!-- Left Card: Strategy Positions -->
          <div class="opstra-positions-card">
            <div>
              <div class="opstra-card-header">
                <span class="opstra-card-title">Strategy Positions</span>
                <button type="button" class="opstra-btn-reset" id="opstra-btn-reset" title="Clear all positions">RESET</button>
              </div>
              <div class="opstra-positions-list" id="opstra-positions-list"></div>
            </div>

            <table class="opstra-metrics-table" aria-label="Strategy summary metrics">
              <tbody>
                <tr><td>Max. Profit</td><td id="opstra-metric-maxprofit">—</td></tr>
                <tr><td>Max. Loss</td><td id="opstra-metric-maxloss">—</td></tr>
                <tr><td>Breakevens</td><td id="opstra-metric-breakevens">—</td></tr>
                <tr><td>Total PNL</td><td id="opstra-metric-totalpnl">—</td></tr>
              </tbody>
            </table>
          </div>

          <!-- Right Card: Payoff Chart / Greeks / P&L -->
          <div class="opstra-payoff-card">
            <div class="opstra-payoff-tabs-row">
              <div class="opstra-payoff-tabs" role="tablist" aria-label="Strategy analysis views">
                <button type="button" class="opstra-tab-btn active" data-tab="payoff" role="tab" aria-selected="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M19 9l-5 5-4-4-3 3"/></svg>
                  PAYOFF CHART
                </button>
                <button type="button" class="opstra-tab-btn" data-tab="greeks" role="tab" aria-selected="false">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h6M7 16h8"/></svg>
                  GREEKS
                </button>
                <button type="button" class="opstra-tab-btn" data-tab="pnl" role="tab" aria-selected="false">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
                  P&amp;L
                </button>
              </div>
              <button type="button" class="opstra-icon-btn opstra-refresh-btn" id="opstra-btn-refresh" title="Refresh quotes and recalculate">↻</button>
            </div>

            <div class="opstra-payoff-subbar" id="opstra-payoff-subbar">
              <div class="opstra-subbar-spacer" aria-hidden="true"></div>
              <div class="opstra-chart-title" id="opstra-chart-title">NIFTY</div>
              <div class="opstra-toggle-group">
                <span>SPOT</span>
                <label class="opstra-switch" title="Toggle Spot / Futures basis">
                  <input type="checkbox" id="opstra-basis-toggle" aria-label="Use futures reference">
                  <span class="opstra-slider"></span>
                </label>
                <span>FUTURES</span>
              </div>
            </div>

            <div class="opstra-chart-container" id="opstra-chart-container"></div>

            <div class="opstra-greeks-strip" id="opstra-greeks-strip">
              <span class="opstra-greek-chip">Positional Delta: <strong id="opstra-pos-delta">—</strong></span>
              <span class="opstra-greek-chip">Theta: <strong id="opstra-pos-theta">—</strong></span>
              <span class="opstra-greek-chip">Gamma: <strong id="opstra-pos-gamma">—</strong></span>
              <span class="opstra-greek-chip">Vega: <strong id="opstra-pos-vega">—</strong></span>
              <span class="opstra-greek-chip opstra-right-pnl">Total PNL: <strong id="opstra-strip-pnl">—</strong></span>
            </div>
          </div>
        </div>

        <!-- Option Chain Section (Exact 11-Column Opstra Table + Futures Order Bar + Pagination) -->
        <section class="opstra-chain-section" id="opstra-chain-section" aria-label="Option Chain">
          <div class="opstra-chain-header">
            <h2 class="opstra-chain-title" id="opstra-chain-title">Option Chain</h2>
            <div class="opstra-chain-right-controls">
              <span class="opstra-chain-futures-quote">Futures: <strong id="opstra-chain-fut-price">—</strong></span>
              <div class="opstra-stepper">
                <button type="button" id="opstra-lot-minus" aria-label="Decrease lots">−</button>
                <input type="number" id="opstra-chain-lots" value="1" min="1" max="1000" aria-label="Lot quantity">
                <button type="button" id="opstra-lot-plus" aria-label="Increase lots">+</button>
              </div>
              <button type="button" id="opstra-btn-fut-sell" class="opstra-btn-fut-sell">SELL</button>
              <button type="button" id="opstra-btn-fut-buy" class="opstra-btn-fut-buy">BUY</button>
            </div>
          </div>

          <div class="opstra-table-container" id="opstra-chain-scroll">
            <table class="opstra-chain-table" aria-label="Option chain strike quotes and actions">
              <thead id="opstra-chain-head">
                <tr class="opstra-chain-cols-row">
                  <th scope="col" class="opstra-th-act">Actions</th>
                  <th scope="col">CallOI</th>
                  <th scope="col">CallLTP</th>
                  <th scope="col">CallIV</th>
                  <th scope="col">CallDelta</th>
                  <th scope="col" class="opstra-th-strike">Strikes</th>
                  <th scope="col">PutDelta</th>
                  <th scope="col">PutIV</th>
                  <th scope="col">PutLTP</th>
                  <th scope="col">PutOI</th>
                  <th scope="col" class="opstra-th-act">Actions</th>
                </tr>
              </thead>
              <tbody id="opstra-chain-body"></tbody>
            </table>
          </div>

          <div class="opstra-chain-pagination" id="opstra-chain-pagination">
            <label class="opstra-page-size-label">
              <span>Rows per page:</span>
              <select id="opstra-chain-page-size" aria-label="Rows per page">
                <option value="all" selected>All</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
            </label>
            <span id="opstra-chain-page-info" class="opstra-page-info">0-0 of 0</span>
            <div class="opstra-page-nav">
              <button type="button" id="opstra-chain-prev" class="opstra-page-btn" aria-label="Previous strikes page" disabled>‹</button>
              <button type="button" id="opstra-chain-next" class="opstra-page-btn" aria-label="Next strikes page" disabled>›</button>
            </div>
          </div>
        </section>

        <!-- Left-Edge Floating Quick-Add Option Chain Tab & Drawer (Exact Opstra) -->
        <button type="button" id="opstra-quick-drawer-tab" class="opstra-quick-tab" title="Option Chain Quick Add" aria-label="Toggle quick Option Chain drawer" aria-expanded="false">▶</button>
        <div id="opstra-quick-drawer-backdrop" class="opstra-drawer-backdrop" hidden></div>
        <aside id="opstra-quick-drawer" class="opstra-quick-drawer" aria-label="Quick Option Chain" hidden>
          <div class="opstra-drawer-head">
            <div class="opstra-drawer-title-row">
              <strong id="opstra-drawer-title">Option Chain</strong>
              <span class="opstra-badge opstra-badge-spot">Spot: <strong id="opstra-drawer-spot">—</strong></span>
              <span class="opstra-badge opstra-badge-future">Futures: <strong id="opstra-drawer-fut">—</strong></span>
              <button type="button" id="opstra-drawer-close" class="opstra-drawer-close" aria-label="Close quick Option Chain">×</button>
            </div>
            <div class="opstra-drawer-subrow">
              <span id="opstra-drawer-clock" class="opstra-drawer-clock">—</span>
              <button type="button" id="opstra-drawer-add" class="opstra-btn-drawer-add" disabled>ADD POSITION(0)</button>
            </div>
          </div>
          <div class="opstra-drawer-table-wrap">
            <table class="opstra-drawer-table" aria-label="Compact quick-add option chain">
              <thead>
                <tr>
                  <th scope="col">Actions</th>
                  <th scope="col">CallDelta</th>
                  <th scope="col">CallLTP</th>
                  <th scope="col" class="opstra-th-strike">Strikes</th>
                  <th scope="col">PutLTP</th>
                  <th scope="col">PutDelta</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody id="opstra-drawer-body"></tbody>
            </table>
          </div>
        </aside>

        <!-- Modals Container -->
        <div id="opstra-modal-container"></div>
      </div>
    `;

    root.IWSMOpstraReplay.install(host);
  }

  root.OpstraSimulator = { init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
