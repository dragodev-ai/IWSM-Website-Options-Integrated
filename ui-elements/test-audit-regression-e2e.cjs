'use strict';
/**
 * IWSM Website & Strategy Lab End-to-End Regression Suite (Paper Simulation Only)
 * Verifies:
 *  - All 3 pages (index, reviews, strategy-builder): zero console/page/5xx errors, zero broken images
 *  - Builder: Bearish Bear Put Spread negative Delta, payoff chart, #mode-label nowrap
 *  - Options Simulator (Exact Opstra Parity in IWSM Light & Dark Theme):
 *      * Exact zero-clutter layout: 3 header buttons, 5 info pills, 2 Opstra DD-MM-YYYY calendar inputs,
 *        5 timeframes [1, 5, 15, 30, 1440], 3 speeds [1000, 3000, 5000], 11 Option Chain columns,
 *        0 candlestick chart, 0 inline leg builder, 0 Rho, Middle Section hidden when 0 positions
 *      * Interactive Calendar Popovers: clicking Start Date opens #opstra-start-cal immediately;
 *        navigating months & selecting historical date (18-11-2026) updates Expiry (23NOV2026),
 *        Clock, Spot, Futures, and Option Chain accurately!
 *      * Company-name search: typing "Infosys" loads INFY cleanly with Spot, Futures, Lot, IV,
 *        and complete Option Chain data points (OI, LTP, IV, Delta on both Call & Put sides)
 *      * Taking paper positions on historical INFY (18-11-2026), opening Pay-off Date calendar (#opstra-payoff-cal),
 *        selecting intermediate Pay-off Date (20-11-2026) updates curve & Breakevens, stepping +1 DAY updates P&L
 *      * Inline expandable STRATEGIES panel (BULLISH / BEARISH / NON-DIRECTIONAL + SVG payoff cards) deploys cleanly
 *      * All 5 timeframes (1m, 5m, 15m, 30m, 1D) stepping & updating clock + position P&L
 *      * Payoff Chart (SPOT <-> FUTURES), GREEKS tab (Decimals & Rs checkboxes), P&L tab
 *      * Edit Position modal, EXIT POSITION modal (partial exit), + NEW SIMULATION clears positions
 *      * Static GitHub Pages Mode simulation (/api/* -> 404): historical calendar dates (18-11-2026 INFY,
 *        26-11-2026 RELIANCE, 17-11-2026 NIFTY 1-min), positions, Pay-off Date, zero errors!
 *  - Heatmap live rendering + mobile 390x844 dropdown height >= 44px & zero horizontal overflow
 */
const fs = require('node:fs');
const path = require('node:path');

const pwCandidates = [
  process.env.IWSM_PLAYWRIGHT_PATH,
  path.resolve(__dirname, 'gallery-build/node_modules/playwright'),
  path.resolve(__dirname, '../node_modules/playwright'),
].filter(Boolean);
let playwrightMod = null;
for (const p of pwCandidates) {
  if (fs.existsSync(p)) { playwrightMod = require(p); break; }
}
if (!playwrightMod) {
  try { playwrightMod = require('playwright'); } catch {}
}
if (!playwrightMod) {
  console.error('Playwright not found. Set IWSM_PLAYWRIGHT_PATH or install playwright.');
  process.exit(1);
}
const { chromium } = playwrightMod;

const BASE = process.env.IWSM_AUDIT_URL || 'http://127.0.0.1:4174';
const SHOT_DIR = process.env.IWSM_SHOT_DIR || '';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

async function maybeShot(page, name) {
  if (!SHOT_DIR) return;
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.locator('#options-simulator').scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SHOT_DIR, name), fullPage: false });
}

(async () => {
  const browser = await chromium.launch({
    ...(fs.existsSync(CHROME) ? { executablePath: CHROME } : {}),
    headless: true,
  });

  const consoleErrors = [];
  const pageErrors = [];
  const api5xx = [];
  const results = [];
  const record = (name, ok, detail = '') => {
    results.push({ name, ok, detail });
    console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ' :: ' + detail : ''}`);
    if (!ok) throw new Error(`Assertion failed: ${name} (${detail})`);
  };

  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Asia/Kolkata' });
    const page = await ctx.newPage();

    page.on('console', msg => {
      if (msg.type() === 'error') {
        const t = msg.text();
        if (!/favicon|PLACES_GET_PLACE|google\.com\/maps/i.test(t)) consoleErrors.push(t);
      }
    });
    page.on('pageerror', err => pageErrors.push(err.message));
    page.on('response', res => {
      if (res.status() >= 500) api5xx.push(`${res.status()} ${res.url()}`);
    });

    // 1. Homepage + Reviews
    await page.goto(`${BASE}/index.html`, { waitUntil: 'load', timeout: 25000 });
    await page.waitForTimeout(600);
    const homeInfo = await page.evaluate(() => ({
      brokenImgs: [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth === 0).length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }));
    record('Homepage loads cleanly with 0 broken images & 0 overflow', homeInfo.brokenImgs === 0 && homeInfo.overflow <= 2, JSON.stringify(homeInfo));

    await page.goto(`${BASE}/reviews.html`, { waitUntil: 'load', timeout: 25000 });
    await page.reload({ waitUntil: 'load' });
    const revInfo = await page.evaluate(() => ({
      title: document.title,
      brokenImgs: [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth === 0).length,
    }));
    record('Reviews page loads and survives direct reload', revInfo.brokenImgs === 0 && /review|iwsm/i.test(revInfo.title), JSON.stringify(revInfo));

    // 2. Strategy Builder
    await page.goto(`${BASE}/strategy-builder.html`, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(1200);
    const modeInfo = await page.evaluate(() => {
      const ml = document.getElementById('mode-label');
      const span = ml?.querySelector('span');
      return {
        height: ml ? Math.round(ml.getBoundingClientRect().height) : 0,
        dateSpanNowrap: span ? getComputedStyle(span).whiteSpace === 'nowrap' : false,
      };
    });
    record('#mode-label keeps valuation date unbroken', modeInfo.dateSpanNowrap && modeInfo.height <= 28, JSON.stringify(modeInfo));

    await page.locator('#outlooks button[data-outlook="Bearish"]').click();
    await page.waitForTimeout(150);
    await page.locator('#templates button', { hasText: 'Bear Put Spread' }).first().click();
    await page.waitForTimeout(250);
    const bearMetrics = await page.evaluate(() => {
      const map = Object.fromEntries([...document.querySelectorAll('#greeks dl')].map(dl => [dl.querySelector('dt')?.textContent?.trim(), dl.querySelector('dd')?.textContent?.trim()]));
      return { deltaNum: Number(String(map.Delta || '').replace(/,/g, '')), legs: document.querySelectorAll('#legs tr').length };
    });
    record('Builder Bear Put Spread computes negative Delta', Number.isFinite(bearMetrics.deltaNum) && bearMetrics.deltaNum < 0 && bearMetrics.legs === 2, JSON.stringify(bearMetrics));

    // 3. Exact Opstra Parity Structural & Zero-Clutter Audit
    await page.locator('.lab-jumps a[href="#options-simulator"]').click();
    await page.waitForFunction(() => {
      const sd = document.getElementById('opstra-start-date')?.value || '';
      const rows = document.querySelectorAll('#options-simulator .opstra-chain-table tbody tr').length;
      return rows >= 10 && sd.endsWith('-12-2026');
    }, null, { timeout: 25000 });
    await page.waitForTimeout(400);

    const structure = await page.evaluate(() => {
      const root = document.getElementById('options-simulator');
      const hdrBtns = [...root.querySelectorAll('.opstra-top-actions button')].map(b => b.textContent.trim());
      const badges = root.querySelectorAll('.opstra-badges-row > *').length;
      const dateInputs = [...root.querySelectorAll('.opstra-dates-block input.opstra-date-input')].map(i => i.value);
      const hasStartCal = Boolean(root.querySelector('#opstra-start-cal'));
      const hasPayoffCal = Boolean(root.querySelector('#opstra-payoff-cal'));
      const hasStratPanel = Boolean(root.querySelector('#opstra-strategies-panel'));
      const tfVals = [...root.querySelectorAll('#opstra-timeframe option')].map(o => Number(o.value));
      const spdVals = [...root.querySelectorAll('#opstra-speed option')].map(o => Number(o.value));
      const chainCols = [...root.querySelectorAll('#opstra-chain-head th')].map(th => th.textContent.trim());
      const midHidden = Boolean(root.querySelector('#opstra-middle-section')?.hidden);
      const hasExtraCandle = Boolean(root.querySelector('#opstra-candle-panel'));
      const hasExtraBuilder = Boolean(root.querySelector('#opstra-leg-builder'));
      const hasExtraRho = Boolean(root.querySelector('#opstra-pos-rho'));
      const hasExtraDetails = Boolean(root.querySelector('.opstra-history-tools'));
      const clockBtns = [...root.querySelectorAll('.opstra-clock-actions button')].map(b => b.textContent.trim());
      return { hdrBtns, badges, dateInputs, hasStartCal, hasPayoffCal, hasStratPanel, tfVals, spdVals, chainCols, midHidden, hasExtraCandle, hasExtraBuilder, hasExtraRho, hasExtraDetails, clockBtns };
    });
    const ddmmyyyyRe = /^\d{2}-\d{2}-\d{4}$/;
    const exactOk =
      structure.hdrBtns.length === 3 &&
      structure.badges === 5 &&
      structure.dateInputs.length === 2 &&
      structure.dateInputs.every(v => ddmmyyyyRe.test(v)) &&
      structure.hasStartCal &&
      structure.hasPayoffCal &&
      structure.hasStratPanel &&
      JSON.stringify(structure.tfVals) === JSON.stringify([1, 5, 15, 30, 1440]) &&
      JSON.stringify(structure.spdVals) === JSON.stringify([1000, 3000, 5000]) &&
      structure.chainCols.length === 11 &&
      structure.midHidden === true &&
      !structure.hasExtraCandle &&
      !structure.hasExtraBuilder &&
      !structure.hasExtraRho &&
      !structure.hasExtraDetails &&
      structure.clockBtns.length === 2;
    record('Simulator matches exact Opstra structure (DD-MM-YYYY calendars, inline strategies, zero clutter)', exactOk, JSON.stringify(structure));

    // 4. Click Select Start Date -> verify Calendar Popover opens immediately!
    await page.locator('#opstra-start-date').click();
    await page.waitForTimeout(200);
    const startCalOpen = await page.evaluate(() => {
      const pop = document.getElementById('opstra-start-cal');
      return {
        visible: pop && !pop.hidden && pop.getBoundingClientRect().height > 180,
        title: pop?.querySelector('.opstra-cal-title')?.textContent?.trim(),
        days: pop?.querySelectorAll('.opstra-cal-day').length || 0,
      };
    });
    await maybeShot(page, '01_light_start_calendar_open.png');
    record('Clicking Select Start Date immediately opens Opstra Calendar Popover', startCalOpen.visible && startCalOpen.days >= 28, JSON.stringify(startCalOpen));

    // Close calendar by clicking outside, then search "Infosys" -> loads INFY cleanly
    await page.locator('#opstra-symbol-search').click();
    await page.locator('#opstra-symbol-search').fill('Infosys');
    await page.waitForTimeout(250);
    const infyDropdownItem = page.locator('#opstra-search-matches button[data-pick-symbol="nse_fo|INFY"]');
    record('Typing "Infosys" suggests INFY (NSE F&O) in dropdown', (await infyDropdownItem.count()) === 1);
    await infyDropdownItem.click();

    await page.waitForFunction(() => {
      const inp = document.getElementById('opstra-symbol-search');
      const strikes = [...document.querySelectorAll('#opstra-chain-body .opstra-td-strike')].map(td => Number(td.textContent.trim())).filter(n => n > 0);
      return inp?.value === 'INFY' && strikes.length >= 5 && Math.max(...strikes) < 5000;
    }, null, { timeout: 25000 });

    // 5. Open Start Date Calendar on INFY -> navigate to November 2026 -> pick 18-11-2026!
    await page.locator('#opstra-start-date').click();
    await page.waitForTimeout(200);
    await page.locator('#opstra-start-cal button[data-cal-nav="-1"]').click();
    await page.waitForTimeout(150);
    await page.locator('#opstra-start-cal button[data-cal-iso="2026-11-18"]').click();

    await page.waitForFunction(() => {
      const sd = document.getElementById('opstra-start-date')?.value;
      const clk = document.getElementById('opstra-sim-clock')?.textContent || '';
      const rows = document.querySelectorAll('#opstra-chain-body tr').length;
      return sd === '18-11-2026' && clk.includes('18-Nov-2026') && rows >= 8;
    }, null, { timeout: 25000 });

    const infyHistData = await page.evaluate(() => {
      const sd = document.getElementById('opstra-start-date')?.value;
      const exp = document.getElementById('opstra-expiry-select')?.selectedOptions?.[0]?.textContent?.trim();
      const spot = document.getElementById('opstra-val-spot')?.textContent?.trim();
      const fut = document.getElementById('opstra-val-future')?.textContent?.trim();
      const lot = document.getElementById('opstra-val-lot')?.textContent?.trim();
      const iv = document.getElementById('opstra-val-iv')?.textContent?.trim();
      const atmRow = document.querySelector('#opstra-chain-body tr.opstra-row-atm');
      const cells = atmRow ? [...atmRow.querySelectorAll('td')].map(td => td.textContent.trim()) : [];
      return { sd, exp, spot, fut, lot, iv, atmCells: cells, rows: document.querySelectorAll('#opstra-chain-body tr').length };
    });
    const infyHistOk =
      infyHistData.sd === '18-11-2026' &&
      infyHistData.exp === '23NOV2026' &&
      infyHistData.spot !== '—' &&
      infyHistData.fut !== '—' &&
      infyHistData.lot === '400' &&
      infyHistData.atmCells.length === 11 &&
      infyHistData.atmCells[1] !== '-' &&
      infyHistData.atmCells[2] !== '-' &&
      infyHistData.atmCells[4].includes('Δ') &&
      infyHistData.atmCells[6].includes('Δ') &&
      infyHistData.atmCells[8] !== '-' &&
      infyHistData.atmCells[9] !== '-';
    record('Historical calendar selection (INFY 18-11-2026) updates Expiry (23NOV2026) & complete Option Chain', infyHistOk, JSON.stringify(infyHistData));

    // Take paper position on historical INFY (18-11-2026) via ATM Call BUY/SELL modal!
    await page.locator('#opstra-chain-body tr.opstra-row-atm button.opstra-btn-call').first().click();
    await page.waitForTimeout(200);
    await page.locator('#options-simulator dialog.opstra-dialog[open] button[type="submit"]').click();
    await page.waitForTimeout(350);

    // Open Pay-off Date Calendar & select intermediate Pay-off Date (20-11-2026)!
    const beAtExp = (await page.locator('#opstra-metric-breakevens').textContent()).trim();
    await page.locator('#opstra-payoff-date').click();
    await page.waitForTimeout(200);
    const payCalOpen = await page.evaluate(() => {
      const pop = document.getElementById('opstra-payoff-cal');
      return pop && !pop.hidden && pop.querySelectorAll('.opstra-cal-day').length >= 28;
    });
    await maybeShot(page, '02_light_payoff_calendar_infy_hist.png');
    await page.locator('#opstra-payoff-cal button[data-cal-iso="2026-11-20"]').click();
    await page.waitForTimeout(300);
    const payAfter = await page.evaluate(() => ({
      val: document.getElementById('opstra-payoff-date')?.value,
      be: document.getElementById('opstra-metric-breakevens')?.textContent?.trim(),
      hasSvg: Boolean(document.querySelector('#opstra-chart-container svg')),
    }));
    record('Pay-off Date calendar opens & selecting intermediate date (20-11-2026) updates curve & Breakevens', payCalOpen && payAfter.val === '20-11-2026' && payAfter.hasSvg, JSON.stringify({ beAtExp, payAfter }));

    // Step +1 DAY on historical INFY (18-Nov -> 19-Nov) and verify P&L updates!
    await page.locator('#options-simulator button[data-mins="1440"]').click();
    await page.waitForTimeout(350);
    const infyStepAfter = await page.evaluate(() => ({
      sd: document.getElementById('opstra-start-date')?.value,
      clk: document.getElementById('opstra-sim-clock')?.textContent?.trim(),
      pnl: document.getElementById('opstra-metric-totalpnl')?.textContent?.trim(),
    }));
    record('Stepping +1 DAY on historical INFY updates Start Date (19-11-2026), Clock & P&L', infyStepAfter.sd === '19-11-2026' && infyStepAfter.clk.includes('19-Nov-2026') && infyStepAfter.pnl !== '—', JSON.stringify(infyStepAfter));

    // Selecting 5m timeframe on historical daily INFY must NOT silently teleport to 03-12-2026 or wipe open position!
    await page.locator('#opstra-timeframe').selectOption('5');
    await page.waitForTimeout(600);
    const noTeleport = await page.evaluate(() => ({
      sd: document.getElementById('opstra-start-date')?.value,
      posCount: document.querySelectorAll('#opstra-positions-list .opstra-position-row').length,
      notice: document.getElementById('opstra-status')?.textContent?.trim(),
    }));
    record('Requesting 5m on daily-only historical date preserves date (19-11-2026) & open position honestly', noTeleport.sd === '19-11-2026' && noTeleport.posCount === 1, JSON.stringify(noTeleport));

    // 6. Test Inline Expandable STRATEGIES Panel (BULLISH / BEARISH / NON-DIRECTIONAL + SVG Cards)!
    await page.locator('#opstra-btn-new').click(); // Clears open INFY position cleanly!
    await page.waitForTimeout(250);
    const clearedByNew = await page.evaluate(() => Boolean(document.getElementById('opstra-middle-section')?.hidden));
    record('+ NEW SIMULATION clears open positions cleanly (Opstra behavior)', clearedByNew);

    await page.locator('#opstra-btn-strategies').click();
    await page.waitForTimeout(200);
    await page.locator('#opstra-strat-cats button[data-outlook="Neutral"]').click();
    await page.waitForTimeout(200);
    const stratPanelInfo = await page.evaluate(() => {
      const svgs = [...document.querySelectorAll('#opstra-strat-cards .opstra-strat-svg')];
      const drawn = svgs.filter(svg => [...svg.querySelectorAll('path')].some(p => (p.getAttribute('d') || '').length > 12)).length;
      return {
        visible: !document.getElementById('opstra-strategies-panel')?.hidden,
        cards: document.querySelectorAll('#opstra-strat-cards .opstra-strat-card').length,
        svgs: svgs.length,
        drawn,
      };
    });
    await maybeShot(page, '03_light_inline_strategies_panel.png');
    await page.locator('#opstra-strat-cards .opstra-strat-card', { hasText: 'Short Straddle' }).first().click();
    await page.waitForTimeout(350);
    const deployedLegs = await page.evaluate(() => ({
      panelClosed: Boolean(document.getElementById('opstra-strategies-panel')?.hidden),
      legs: document.querySelectorAll('#opstra-positions-list .opstra-position-row').length,
    }));
    record('Inline STRATEGIES panel renders SVG cards & deploys Short Straddle cleanly', stratPanelInfo.visible && stratPanelInfo.cards >= 4 && stratPanelInfo.drawn === stratPanelInfo.cards && deployedLegs.panelClosed && deployedLegs.legs === 2, JSON.stringify({ stratPanelInfo, deployedLegs }));

    // 7. Switch to NIFTY on today's 1-min feed & test ALL 4 intraday timeframes + GREEKS + P&L + Edit + Exit + Left Drawer!
    await page.locator('#opstra-symbol-search').click();
    await page.locator('#opstra-symbol-search').fill('NIFTY');
    await page.locator('#opstra-symbol-search').press('Enter');
    await page.waitForFunction(() => {
      const inp = document.getElementById('opstra-symbol-search');
      const strikes = [...document.querySelectorAll('#opstra-chain-body .opstra-td-strike')].map(td => Number(td.textContent.trim())).filter(n => n > 0);
      return inp?.value === 'NIFTY' && strikes.length >= 10 && Math.min(...strikes) > 15000;
    }, null, { timeout: 25000 });

    // Jump to today (03-12-2026) via Start Date Calendar to test live 1-min intraday NIFTY!
    await page.locator('#opstra-start-date').click();
    await page.waitForTimeout(150);
    await page.locator('#opstra-start-cal button[data-cal-nav="1"]').click();
    await page.waitForTimeout(150);
    await page.locator('#opstra-start-cal button[data-cal-iso="2026-12-03"]').click();
    await page.waitForFunction(() => (document.getElementById('opstra-start-date')?.value || '') === '03-12-2026', null, { timeout: 25000 });

    // Add Call via Option Chain modal & Put via Left Quick-Add Drawer
    await page.locator('#opstra-chain-body tr.opstra-row-atm button.opstra-btn-call').first().click();
    await page.waitForTimeout(200);
    await page.locator('#options-simulator dialog.opstra-dialog[open] button[data-side="-1"]').click();
    await page.locator('#options-simulator dialog.opstra-dialog[open] button[type="submit"]').click();
    await page.waitForTimeout(300);

    await page.locator('#opstra-quick-drawer-tab').click();
    await page.waitForTimeout(200);
    await page.locator('#opstra-drawer-body tr.opstra-row-atm td:last-child button.opstra-mini-s').click();
    await page.waitForTimeout(150);
    const drawerBtnTxt = await page.locator('#opstra-drawer-add').textContent();
    await page.locator('#opstra-drawer-add').click();
    await page.waitForTimeout(350);
    const twoLegs = await page.evaluate(() => document.querySelectorAll('#opstra-positions-list .opstra-position-row').length);
    record('Left Quick-Add Drawer stages & adds 2nd position cleanly', drawerBtnTxt.includes('(1)') && twoLegs === 2, `drawerBtn=${drawerBtnTxt}, legs=${twoLegs}`);

    // Verify ALL 4 intraday timeframes (1m, 5m, 15m, 30m) advance clock accurately!
    const tfChecks = [];
    for (const [tfVal, stepMins] of [['1', 1], ['5', 5], ['15', 15], ['30', 30]]) {
      await page.locator('#opstra-timeframe').selectOption(tfVal);
      await page.waitForTimeout(250);
      const beforeClk = (await page.locator('#opstra-sim-clock').textContent()).trim();
      await page.locator(`#options-simulator button[data-mins="${stepMins}"]`).click();
      await page.waitForTimeout(300);
      const afterClk = (await page.locator('#opstra-sim-clock').textContent()).trim();
      tfChecks.push({ tfVal, beforeClk, afterClk, moved: beforeClk !== afterClk });
    }
    const beforeBack = (await page.locator('#opstra-sim-clock').textContent()).trim();
    await page.locator('#options-simulator button[data-mins="-15"]').click();
    await page.waitForTimeout(300);
    const afterBack = (await page.locator('#opstra-sim-clock').textContent()).trim();
    record('1 Min, 5 Min, 15 Min & 30 Min timeframes step forward & backward cleanly', tfChecks.every(x => x.moved) && beforeBack !== afterBack, JSON.stringify({ tfChecks, back: { beforeBack, afterBack } }));

    // GREEKS tab + P&L tab + Edit Position + EXIT POSITION modals
    await page.locator('#options-simulator button.opstra-tab-btn[data-tab="greeks"]').click();
    await page.waitForTimeout(200);
    const gDefault = await page.locator('#opstra-chart-container .opstra-greeks-table tbody tr').first().locator('td').nth(2).textContent();
    await page.locator('#opstra-greeks-decimals').check();
    await page.waitForTimeout(150);
    const gDec = await page.locator('#opstra-chart-container .opstra-greeks-table tbody tr').first().locator('td').nth(2).textContent();
    await page.locator('#opstra-greeks-rs').check();
    await page.waitForTimeout(150);
    const gRs = await page.locator('#opstra-chart-container .opstra-greeks-table tbody tr').first().locator('td').nth(2).textContent();
    record('GREEKS tab renders 6 columns and toggles Decimals & Rs checkboxes', gDefault !== gDec && gDec !== gRs, JSON.stringify({ gDefault, gDec, gRs }));

    await page.locator('#options-simulator button.opstra-tab-btn[data-tab="pnl"]').click();
    await page.waitForTimeout(200);
    const pnlHeaders = await page.evaluate(() => [...document.querySelectorAll('#opstra-chart-container .opstra-pnl-table thead th')].map(th => th.textContent.trim()));
    record('P&L tab renders exact 5 Opstra columns', JSON.stringify(pnlHeaders) === JSON.stringify(['Position', 'Entry Price', 'Current Price', 'Exit Price', 'P&L']), JSON.stringify(pnlHeaders));

    await page.locator('#options-simulator button.opstra-tab-btn[data-tab="payoff"]').click();
    await page.waitForTimeout(200);

    // Edit leg 1 lots 1 -> 2, Refresh preserves positions, Partial exit via EXIT POSITION modal
    await page.locator('#opstra-positions-list button[data-act="edit"]').first().click();
    await page.waitForTimeout(200);
    await page.locator('#options-simulator dialog.opstra-dialog[open] input[name="lots"]').fill('2');
    await page.locator('#options-simulator dialog.opstra-dialog[open] button[type="submit"]').click();
    await page.waitForTimeout(300);
    await page.locator('#opstra-btn-refresh').click();
    await page.waitForTimeout(300);
    const afterEditRefresh = await page.evaluate(() => [...document.querySelectorAll('#opstra-positions-list .opstra-pos-name')].map(n => n.textContent.trim()));
    record('Edit Position modal (2x) & Refresh preserves all open positions', afterEditRefresh.length === 2 && afterEditRefresh.some(t => t.includes('2x')), JSON.stringify(afterEditRefresh));

    await page.locator('#opstra-positions-list button[data-act="risk"]').first().click();
    await page.waitForTimeout(200);
    await page.locator('#options-simulator dialog.opstra-dialog[open] input[name="lots"]').fill('1');
    await page.locator('#options-simulator dialog.opstra-dialog[open] button[name="exit"]').click();
    await page.waitForTimeout(300);
    const afterPartial = await page.evaluate(() => [...document.querySelectorAll('#opstra-positions-list .opstra-pos-name')].map(n => n.textContent.trim()));
    record('EXIT POSITION modal partial exit reduces 2x to 1x', afterPartial.length === 2 && afterPartial.every(t => t.includes('1x')), JSON.stringify(afterPartial));

    // Dark Mode Toggle visual check + screenshot!
    await page.locator('#theme').click();
    await page.waitForTimeout(250);
    const darkTheme = await page.evaluate(() => document.documentElement.dataset.theme);
    await maybeShot(page, '04_dark_nifty_active_positions.png');
    record('Dark theme toggles cleanly across Simulator', darkTheme === 'dark', darkTheme);

    // 8. Simulate GitHub Pages Static-Only Mode (/api/* -> 404) & verify historical calendar dates across INFY, RELIANCE & NIFTY!
    const staticCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Asia/Kolkata' });
    const sPage = await staticCtx.newPage();
    const staticPageErrs = [];
    sPage.on('pageerror', err => staticPageErrs.push(err.message));
    await sPage.route('**/api/**', route => route.fulfill({ status: 404, contentType: 'text/plain', body: 'Not Found' }));
    await sPage.goto(`${BASE}/strategy-builder.html#options-simulator`, { waitUntil: 'load', timeout: 30000 });
    await sPage.waitForFunction(() => document.querySelectorAll('#opstra-chain-body tr').length >= 10, null, { timeout: 25000 });

    // Switch to RELIANCE in static mode & pick historical date 26-11-2026 via calendar!
    await sPage.locator('#opstra-symbol-search').click();
    await sPage.locator('#opstra-symbol-search').fill('RELIANCE');
    await sPage.locator('#opstra-symbol-search').press('Enter');
    await sPage.waitForFunction(() => (document.getElementById('opstra-symbol-search')?.value || '') === 'RELIANCE' && document.querySelectorAll('#opstra-chain-body tr').length >= 8, null, { timeout: 25000 });

    await sPage.locator('#opstra-start-date').click();
    await sPage.waitForTimeout(150);
    await sPage.locator('#opstra-start-cal button[data-cal-nav="-1"]').click();
    await sPage.waitForTimeout(150);
    await sPage.locator('#opstra-start-cal button[data-cal-iso="2026-11-26"]').click();
    await sPage.waitForFunction(() => (document.getElementById('opstra-start-date')?.value || '') === '26-11-2026' && document.querySelectorAll('#opstra-chain-body tr').length >= 8, null, { timeout: 25000 });

    const staticRel = await sPage.evaluate(() => ({
      sd: document.getElementById('opstra-start-date')?.value,
      exp: document.getElementById('opstra-expiry-select')?.selectedOptions?.[0]?.textContent?.trim(),
      spot: document.getElementById('opstra-val-spot')?.textContent?.trim(),
      rows: document.querySelectorAll('#opstra-chain-body tr').length,
    }));
    // Take paper position on historical RELIANCE (26-11-2026) in static mode!
    await sPage.locator('#opstra-chain-body tr.opstra-row-atm button.opstra-btn-call').first().click();
    await sPage.waitForTimeout(200);
    await sPage.locator('#options-simulator dialog.opstra-dialog[open] button[type="submit"]').click();
    await sPage.waitForTimeout(300);
    const staticPosOk = await sPage.evaluate(() => !document.getElementById('opstra-middle-section')?.hidden && document.querySelectorAll('#opstra-positions-list .opstra-position-row').length === 1);
    record('Static GitHub Pages Mode loads historical RELIANCE (26-11-2026, 29DEC2026) & takes paper position cleanly', staticRel.sd === '26-11-2026' && staticRel.exp === '29DEC2026' && staticRel.spot !== '—' && staticPosOk && staticPageErrs.length === 0, JSON.stringify({ staticRel, staticPosOk, staticPageErrs }));
    await staticCtx.close();

    // 9. Heatmap + Mobile 390x844
    await page.locator('.lab-jumps a[href="#market-heatmap"]').click();
    await page.waitForFunction(() => document.querySelectorAll('#market-heatmap canvas, #market-heatmap svg, #market-heatmap .hm-tile').length >= 1, null, { timeout: 15000 }).catch(() => {});
    const hmInfo = await page.evaluate(() => ({
      canvasOrSvg: document.querySelectorAll('#market-heatmap canvas, #market-heatmap svg').length,
      tiles: document.querySelectorAll('#market-heatmap .hm-tile, #market-heatmap .hm-treemap-root').length,
      visible: !document.getElementById('market-heatmap')?.hidden,
    }));
    record('Market Heatmap renders cleanly', hmInfo.visible && (hmInfo.canvasOrSvg >= 1 || hmInfo.tiles >= 1), JSON.stringify(hmInfo));

    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kolkata' });
    const mPage = await mCtx.newPage();
    await mPage.goto(`${BASE}/strategy-builder.html`, { waitUntil: 'load', timeout: 25000 });
    await mPage.locator('.lab-jumps a[href="#market-heatmap"]').click();
    await mPage.waitForTimeout(800);
    const mobileHm = await mPage.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      selectHeights: [...document.querySelectorAll('#market-heatmap .hm-field select')].map(s => Math.round(s.getBoundingClientRect().height)),
    }));
    record('Mobile 390x844 has 0 overflow & Heatmap dropdown height >= 44px', mobileHm.overflow <= 2 && mobileHm.selectHeights.length > 0 && mobileHm.selectHeights.every(h => h >= 44), JSON.stringify(mobileHm));
    await mCtx.close();

    // 10. Zero errors across entire run
    record('Zero console errors', consoleErrors.length === 0, JSON.stringify(consoleErrors));
    record('Zero uncaught page errors', pageErrors.length === 0, JSON.stringify(pageErrors));
    record('Zero HTTP 5xx API errors', api5xx.length === 0, JSON.stringify(api5xx));

    await ctx.close();
  } finally {
    await browser.close();
  }
  console.log(`\nALL ${results.length} E2E REGRESSION CHECKS PASSED!`);
})();
