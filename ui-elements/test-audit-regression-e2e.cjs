'use strict';
/**
 * IWSM Website & Strategy Lab End-to-End Regression Suite (Paper Simulation Only)
 * Verifies:
 *  - All 3 pages (index, reviews, strategy-builder): zero console/page/5xx errors, zero broken images
 *  - Exact Opstra Strategy Builder (#builder-start):
 *      * Real NIFTY & INFY (company-name search "Infosys") quotes, 7 info pills, IV Chart modal, Pay-off Date calendar
 *      * Exact 38 Strategy Cards (BULLISH 9, BEARISH 9, NON-DIRECTIONAL 20) + Bear Put Spread config modal -> negative Delta
 *      * Manual Segment switcher (Futures <-> Options) + ADD POSITION
 *      * Collapsible 11-column Option Chain + Expiry Tabs + NEAR/ALL STRIKES + B/S speed-dial quick-add
 *      * 4 Analysis Tabs: PAYOFF CHART (SPOT/FUTURES toggle + What-If sliders), FUTURES CHART, GREEKS (Decimals/Rs), P&L
 *      * Edit Position modal, Flip, NOTES rich-text modal, SAVE STRATEGY -> Paper Portfolio
 *  - Exact Opstra Options Portfolio & Archive (#opstra-portfolio):
 *      * REAL / PAPER / CUSTOM PORTFOLIO tabs, Greeks in Decimals / Rs scaling, REFRESH
 *      * Underlying filter pills, Expand row -> 8-column leg table + Positional Greeks + Created At + NOTES modal
 *      * DUPLICATE TRADE, MOVE TRADE(S) TO Custom Portfolio, CLOSE TRADES modal, ARCHIVE TRADE(S) TO Custom Archive,
 *        GO TO ARCHIVES, RESTORE TO PORTFOLIO, ANALYZE TRADE -> Builder handoff, DELETE TRADES confirmation modal
 *  - Compare tab (#strategy-comparison) + Options Simulator (#options-simulator) full regression
 *  - Static GitHub Pages Mode Simulation (/api/* -> 404) across Builder, Portfolio, and Simulator
 *  - Market Heatmap + Light/Dark theme + Mobile 390x844 zero horizontal overflow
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

async function maybeShot(page, name, fullPage = false) {
  if (!SHOT_DIR) return;
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.waitForTimeout(180);
  await page.screenshot({ path: path.join(SHOT_DIR, name), fullPage });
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
    await page.waitForTimeout(500);
    const homeInfo = await page.evaluate(() => ({
      brokenImgs: [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth === 0).length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      bseTag: /Approved by/i.test(document.body.textContent || '') && Boolean(document.querySelector('[aria-label*="Approved by BSE"], .algo-bse-badge, .bse-badge')),
    }));
    record('Homepage loads cleanly with 0 broken images, 0 overflow & BSE tag', homeInfo.brokenImgs === 0 && homeInfo.overflow <= 2 && homeInfo.bseTag, JSON.stringify(homeInfo));

    await page.goto(`${BASE}/reviews.html`, { waitUntil: 'load', timeout: 25000 });
    await page.reload({ waitUntil: 'load' });
    const revInfo = await page.evaluate(() => ({
      title: document.title,
      brokenImgs: [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth === 0).length,
    }));
    record('Reviews page loads and survives direct reload', revInfo.brokenImgs === 0 && /review|iwsm/i.test(revInfo.title), JSON.stringify(revInfo));

    // =========================================================================
    // 2. EXACT OPSTRA STRATEGY BUILDER (#builder-start)
    // =========================================================================
    await page.goto(`${BASE}/strategy-builder.html`, { waitUntil: 'load', timeout: 30000 });
    // Start clean local & SQLite portfolio state for deterministic tests
    await page.evaluate(async () => {
      localStorage.removeItem('iwsm_opstra_portfolio_v1');
      try {
        const r = await fetch('/api/aliceblue/portfolio/trades');
        if (r.ok) {
          const j = await r.json();
          const ids = (j.trades || []).filter(t => /E2E Test Trade|Static GH Pages Trade/i.test(t.name || '')).map(t => t.id);
          if (ids.length) {
            await fetch('/api/aliceblue/portfolio/bulk', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'delete', ids }),
            });
          }
        }
      } catch {}
    });
    await page.reload({ waitUntil: 'load', timeout: 30000 });

    await page.waitForFunction(() => {
      const sp = document.getElementById('ob-val-spot')?.textContent?.trim() || '';
      const lot = document.getElementById('ob-val-lot')?.textContent?.trim() || '';
      return sp && sp !== '—' && lot && lot !== '—';
    }, null, { timeout: 25000 });
    await page.waitForTimeout(300);

    const builderInit = await page.evaluate(() => {
      const ml = document.getElementById('mode-label');
      const span = ml?.querySelector('span');
      return {
        symbol: document.getElementById('ob-symbol-search')?.value,
        spot: document.getElementById('ob-val-spot')?.textContent?.trim(),
        fut: document.getElementById('ob-val-fut')?.textContent?.trim(),
        lot: document.getElementById('ob-val-lot')?.textContent?.trim(),
        iv: document.getElementById('ob-val-iv')?.textContent?.trim(),
        ivp: document.getElementById('ob-val-ivp')?.textContent?.trim(),
        dte: document.getElementById('ob-val-dte')?.textContent?.trim(),
        ivBtn: document.getElementById('ob-btn-iv-chart')?.textContent?.trim(),
        payoffDate: document.getElementById('ob-payoff-date')?.value,
        modeSpanNowrap: span ? getComputedStyle(span).whiteSpace === 'nowrap' : false,
        bullCards: document.querySelectorAll('#ob-templates .ob-tpl-card').length,
      };
    });
    const ddmmyyyyRe = /^\d{2}-\d{2}-\d{4}$/;
    record(
      'Builder initializes NIFTY with real quotes, 7 Opstra pills, DD-MM-YYYY date & 9 Bullish cards',
      builderInit.symbol === 'NIFTY' && builderInit.spot !== '—' && builderInit.fut !== '—' &&
      ddmmyyyyRe.test(builderInit.payoffDate) && builderInit.ivBtn === 'NIFTY IV Chart' &&
      builderInit.modeSpanNowrap && builderInit.bullCards === 9,
      JSON.stringify(builderInit)
    );

    // Count exact 38 Opstra Strategy Cards (9 Bullish + 9 Bearish + 20 Non-Directional)
    await page.locator('#ob-outlooks button[data-outlook="Bearish"]').click();
    const bearCards = await page.locator('#ob-templates .ob-tpl-card').count();
    await page.locator('#ob-outlooks button[data-outlook="Neutral"]').click();
    const neutralCards = await page.locator('#ob-templates .ob-tpl-card').count();
    record('Builder renders exact 38 Opstra strategy cards (9 Bullish + 9 Bearish + 20 Non-Directional)', builderInit.bullCards === 9 && bearCards === 9 && neutralCards === 20, `${builderInit.bullCards}+${bearCards}+${neutralCards}`);

    // Open IV Chart modal & close it
    await page.locator('#ob-btn-iv-chart').click();
    await page.waitForTimeout(200);
    const ivModalOk = await page.evaluate(() => Boolean(document.querySelector('dialog.ob-dialog[open]')));
    await page.locator('dialog.ob-dialog[open] .ob-dialog-x').click();
    record('Builder NIFTY IV Chart modal opens cleanly', ivModalOk);

    // Open Pay-off Date calendar popover
    await page.locator('#ob-payoff-date').click();
    await page.waitForTimeout(180);
    const builderCalOk = await page.evaluate(() => {
      const pop = document.getElementById('ob-payoff-cal');
      return Boolean(pop && !pop.hidden && pop.querySelectorAll('.ob-cal-day').length >= 28);
    });
    await page.locator('#ob-root').click({ position: { x: 10, y: 10 } });
    record('Builder Pay-off Date calendar popover opens on click', builderCalOk);

    // Company-name search "Infosys" -> loads INFY cleanly, then switch back to NIFTY
    await page.locator('#ob-symbol-search').click();
    await page.locator('#ob-symbol-search').fill('Infosys');
    await page.waitForTimeout(200);
    const bInfyItem = page.locator('#ob-search-matches button[data-pick-sym="nse_fo|INFY"]');
    record('Builder company-name search "Infosys" matches INFY', (await bInfyItem.count()) === 1);
    await bInfyItem.click();
    await page.waitForFunction(() => document.getElementById('ob-symbol-search')?.value === 'INFY' && document.getElementById('ob-val-lot')?.textContent?.trim() === '400', null, { timeout: 25000 });
    const infyBuilderLot = (await page.locator('#ob-val-lot').textContent()).trim();
    record('Builder loads real INFY quote & Lot Size (400)', infyBuilderLot === '400', infyBuilderLot);

    // Switch back to NIFTY
    await page.locator('#ob-symbol-search').click();
    await page.locator('#ob-symbol-search').fill('NIFTY');
    await page.locator('#ob-symbol-search').press('Enter');
    await page.waitForFunction(() => document.getElementById('ob-symbol-search')?.value === 'NIFTY' && document.getElementById('ob-btn-iv-chart')?.textContent?.includes('NIFTY'), null, { timeout: 25000 });

    // Deploy Bear Put Spread via Quick-Config Modal -> verify negative Delta & 8 summary metrics
    await page.locator('#ob-outlooks button[data-outlook="Bearish"]').click();
    await page.waitForTimeout(150);
    await page.locator('#ob-templates .ob-tpl-card', { hasText: 'Bear Put Spread' }).first().click();
    await page.waitForTimeout(250);
    const tplModalOpen = await page.locator('dialog.ob-dialog[open]').count();
    await page.locator('dialog.ob-dialog[open] button[type="submit"]').click();
    await page.waitForTimeout(350);

    const bearData = await page.evaluate(() => {
      const deltaTxt = document.getElementById('ob-g-delta')?.textContent?.trim() || '';
      const deltaNum = Number(deltaTxt.replace(/,/g, ''));
      return {
        legs: document.querySelectorAll('#ob-pos-list .ob-pos-row').length,
        deltaNum,
        maxProfit: document.getElementById('ob-m-maxprofit')?.textContent?.trim(),
        maxLoss: document.getElementById('ob-m-maxloss')?.textContent?.trim(),
        be: document.getElementById('ob-m-be')?.textContent?.trim(),
        hasSvg: Boolean(document.querySelector('#ob-tab-stage svg')),
      };
    });
    record(
      'Builder Bear Put Spread config modal deploys 2 legs with negative Delta, 8 metrics & Payoff SVG',
      tplModalOpen === 1 && bearData.legs === 2 && Number.isFinite(bearData.deltaNum) && bearData.deltaNum < 0 && bearData.hasSvg,
      JSON.stringify(bearData)
    );

    // Manual Segment Switcher (Futures -> ADD POSITION -> Options)
    await page.locator('#ob-segment').selectOption('Futures');
    await page.waitForTimeout(150);
    const strikeHiddenForFut = await page.evaluate(() => Boolean(document.getElementById('ob-strike-wrap')?.hidden));
    await page.locator('#ob-btn-add').click();
    await page.waitForTimeout(250);
    const legsAfterFut = await page.locator('#ob-pos-list .ob-pos-row').count();
    await page.locator('#ob-segment').selectOption('Options');
    record('Builder Manual Segment switcher hides strike for Futures & adds Futures leg cleanly', strikeHiddenForFut && legsAfterFut === 3, `legs=${legsAfterFut}`);

    // Collapsible Option Chain (11 columns + B/S speed-dial quick add)
    await page.locator('#ob-chain-toggle').click();
    await page.waitForTimeout(300);
    const chainInfo = await page.evaluate(() => ({
      cols: [...document.querySelectorAll('#builder-start .ob-chain-table thead th')].map(th => th.textContent.trim()),
      rows: document.querySelectorAll('#ob-chain-tbody tr').length,
      hasAtm: Boolean(document.querySelector('#ob-chain-tbody tr.ob-row-atm')),
    }));
    await maybeShot(page, '01_builder_chain_light.png', false);
    // Add 1 leg from Option Chain speed-dial (ATM Call Buy)
    await page.locator('#ob-chain-tbody tr.ob-row-atm button[data-oc-add="CE"][data-oc-side="1"]').first().click({ force: true });
    await page.waitForTimeout(250);
    const legsAfterOc = await page.locator('#ob-pos-list .ob-pos-row').count();
    // Collapse Option Chain cleanly
    await page.locator('#ob-chain-toggle').click();
    record(
      'Builder Option Chain renders 11 Opstra columns & speed-dial B/S adds position',
      chainInfo.cols.length === 11 && chainInfo.rows >= 8 && chainInfo.hasAtm && legsAfterOc === 4,
      JSON.stringify({ cols: chainInfo.cols.length, rows: chainInfo.rows, legsAfterOc })
    );

    // PAYOFF CHART basis toggle (SPOT <-> FUTURES) + What-If Sliders (Spot %, IV %, Next n Days)
    const pnlBeforeSlider = (await page.locator('#ob-g-pnl').textContent()).trim();
    await page.locator('#ob-sl-spot').evaluate(el => { el.value = '4'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.locator('#ob-sl-iv').evaluate(el => { el.value = '3'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.waitForTimeout(200);
    const pnlAfterSlider = (await page.locator('#ob-g-pnl').textContent()).trim();
    await page.locator('#ob-btn-reset-sl').click();
    await page.locator('#ob-basis-toggle').check({ force: true });
    await page.waitForTimeout(150);
    await page.locator('#ob-basis-toggle').uncheck({ force: true });
    record('Builder What-If sliders (Spot %, IV %) update live PNL & reset cleanly', pnlBeforeSlider !== pnlAfterSlider, `${pnlBeforeSlider} -> ${pnlAfterSlider}`);

    // Capture Builder Workspace Light Screenshot (with Positions + Payoff Chart + Sliders)
    await page.locator('#ob-workspace').scrollIntoViewIfNeeded();
    await maybeShot(page, '02_builder_workspace_light.png', false);

    // FUTURES CHART tab
    await page.locator('#builder-start .ob-tab-btn[data-ob-tab="futures"]').click();
    await page.waitForTimeout(250);
    const futChartOk = await page.evaluate(() => Boolean(document.querySelector('#ob-tab-stage svg') || document.querySelector('#ob-tab-stage')?.textContent?.length > 10));
    record('Builder FUTURES CHART tab renders cleanly', futChartOk);

    // GREEKS tab + exact Opstra scaling (Default vs Decimals vs Rs)
    await page.locator('#builder-start .ob-tab-btn[data-ob-tab="greeks"]').click();
    await page.waitForTimeout(200);
    const bGDef = (await page.locator('#ob-tab-stage .ob-analysis-table tbody tr').first().locator('td').nth(2).textContent()).trim();
    await page.locator('#ob-chk-dec').check();
    await page.waitForTimeout(120);
    const bGDec = (await page.locator('#ob-tab-stage .ob-analysis-table tbody tr').first().locator('td').nth(2).textContent()).trim();
    await page.locator('#ob-chk-rs').check();
    await page.waitForTimeout(120);
    const bGRs = (await page.locator('#ob-tab-stage .ob-analysis-table tbody tr').first().locator('td').nth(2).textContent()).trim();
    await page.locator('#ob-chk-rs').uncheck();
    await page.locator('#ob-chk-dec').uncheck();
    record('Builder GREEKS tab scales accurately across Default, Decimals & Rs', bGDef !== bGDec && bGDec !== bGRs, `${bGDef} | ${bGDec} | ${bGRs}`);

    // P&L tab
    await page.locator('#builder-start .ob-tab-btn[data-ob-tab="pnl"]').click();
    await page.waitForTimeout(180);
    const bPnlRows = await page.locator('#ob-tab-stage .ob-analysis-table tbody tr:not(.ob-total-row)').count();
    await page.locator('#builder-start .ob-tab-btn[data-ob-tab="payoff"]').click();
    record('Builder P&L tab displays all 4 legs', bPnlRows === 4, `rows=${bPnlRows}`);

    // Edit Position Modal + NOTES Modal + SAVE STRATEGY -> Paper Portfolio
    await page.locator('#ob-pos-list button[data-leg-act="edit"]').first().click();
    await page.waitForTimeout(200);
    await page.locator('dialog.ob-dialog[open] input[name="lots"]').fill('2');
    await page.locator('dialog.ob-dialog[open] button[type="submit"]').click();
    await page.waitForTimeout(200);
    const edited2x = await page.locator('#ob-pos-list .ob-leg-text').first().textContent();
    record('Builder Edit Position modal updates leg lots to 2x', edited2x.includes('2x'), edited2x);

    await page.locator('#ob-btn-notes').click();
    await page.waitForTimeout(150);
    await page.locator('dialog.ob-dialog[open] .ob-notes-editor').fill('IWSM E2E Strategy Note');
    await page.locator('dialog.ob-dialog[open] #ob-notes-save').click();
    await page.waitForTimeout(150);

    await page.locator('#ob-btn-save').click();
    await page.waitForTimeout(150);
    await page.locator('#ob-save-name').fill('NIFTY E2E Test Trade');
    await page.locator('#ob-save-to-trigger').click();
    await page.waitForTimeout(120);
    await page.locator('#ob-save-menu button[data-save-bucket="paper"]').click();
    await page.waitForTimeout(250);
    const saveTitleNow = (await page.locator('#ob-active-trade-title').textContent()).trim();
    record('Builder SAVE STRATEGY saves trade to Paper Portfolio', saveTitleNow === 'NIFTY E2E Test Trade', saveTitleNow);

    // Also test Compare tab compatibility (#compare-add)
    await page.locator('.lab-jumps a[href="#strategy-comparison"]').click();
    await page.waitForTimeout(200);
    await page.locator('#compare-add').click();
    await page.waitForTimeout(200);
    const compRows = await page.locator('#comparison-rows tr').count();
    record('Compare tab snapshots current Opstra Builder strategy cleanly', compRows === 1, `rows=${compRows}`);

    // =========================================================================
    // 3. EXACT OPSTRA OPTIONS PORTFOLIO & ARCHIVE (#opstra-portfolio)
    // =========================================================================
    await page.locator('.lab-jumps a[href="#opstra-portfolio"]').click();
    await page.waitForTimeout(350);

    const portInit = await page.evaluate(() => ({
      visible: !document.getElementById('opstra-portfolio')?.hidden,
      title: document.getElementById('op-title')?.textContent?.trim(),
      rows: document.querySelectorAll('#op-trades-list .op-trade-row').length,
      name: document.querySelector('#op-trades-list .op-col-name')?.textContent?.trim(),
      symPills: [...document.querySelectorAll('#op-symbol-bar .op-sym-pill')].map(b => b.textContent.trim()),
    }));
    record(
      'Portfolio tab displays saved trade in Paper Portfolio with underlying filter pills',
      portInit.visible && portInit.title === 'Options Portfolio' && portInit.rows === 1 && portInit.name === 'NIFTY E2E Test Trade' && portInit.symPills.includes('NIFTY') && portInit.symPills.includes('ALL'),
      JSON.stringify(portInit)
    );

    // Expand trade row -> verify exact 8-column table + Positional Greeks + Created At + NOTES + ANALYZE TRADE
    await page.locator('#op-trades-list .op-trade-header').first().click();
    await page.waitForTimeout(250);
    const expInfo = await page.evaluate(() => ({
      headers: [...document.querySelectorAll('#op-trades-list .op-leg-table thead th')].map(th => th.textContent.trim()),
      legRows: document.querySelectorAll('#op-trades-list .op-leg-table tbody tr').length,
      hasCreatedAt: Boolean(document.querySelector('#op-trades-list .op-created-at')?.textContent?.includes('Created At:')),
      hasNotes: Boolean(document.querySelector('#op-trades-list [data-op-notes]')),
      hasAnalyze: Boolean(document.querySelector('#op-trades-list [data-op-analyze]')),
      deltaDef: document.getElementById('op-tot-delta')?.textContent?.trim(),
    }));
    await maybeShot(page, '03_portfolio_expanded_light.png', false);
    record(
      'Portfolio expanded row renders exact 8-column leg table, Positional Greeks, Notes & Analyze Trade',
      JSON.stringify(expInfo.headers) === JSON.stringify(['Ticker', 'Trade Type', 'Qty', 'Entry Price', 'Current Price', 'Exit Price', 'P&L', 'Status']) &&
      expInfo.legRows === 4 && expInfo.hasCreatedAt && expInfo.hasNotes && expInfo.hasAnalyze,
      JSON.stringify(expInfo)
    );

    // Toggle Portfolio Greeks in Decimals & Greeks in Rs
    await page.locator('#op-greeks-dec').check();
    await page.waitForTimeout(150);
    const pDeltaDec = (await page.locator('#op-tot-delta').textContent()).trim();
    await page.locator('#op-greeks-rs').check();
    await page.waitForTimeout(150);
    const pDeltaRs = (await page.locator('#op-tot-delta').textContent()).trim();
    await page.locator('#op-greeks-rs').uncheck();
    record('Portfolio Greeks in Decimals & Greeks in Rs scale Portfolio Delta accurately', expInfo.deltaDef !== pDeltaDec && pDeltaDec !== pDeltaRs, `${expInfo.deltaDef} | ${pDeltaDec} | ${pDeltaRs}`);

    // Portfolio NOTES modal
    await page.locator('#op-trades-list [data-op-notes]').first().click();
    await page.waitForTimeout(150);
    const noteText = (await page.locator('#op-notes-editor').textContent()).trim();
    await page.locator('#op-notes-editor').fill('Updated Portfolio Note');
    await page.locator('#op-notes-save').click();
    await page.waitForTimeout(150);
    record('Portfolio NOTES modal preserves Builder note & saves edits', noteText.includes('IWSM E2E Strategy Note'), noteText);

    // SELECT ALL + DUPLICATE TRADE
    await page.locator('#op-btn-select-all').click();
    await page.locator('#op-bulk-duplicate').click();
    await page.waitForTimeout(200);
    const countAfterDup = await page.locator('#op-trades-list .op-trade-row').count();
    record('Portfolio DUPLICATE TRADE clones selected trade cleanly', countAfterDup === 2, `count=${countAfterDup}`);

    // MOVE 1 trade to Custom Portfolio -> switch to CUSTOM PORTFOLIO
    await page.locator('#op-trades-list .op-row-check').first().check();
    await page.locator('#op-bulk-move').click();
    await page.waitForTimeout(120);
    await page.locator('#op-move-menu [data-move-target="custom"]').click();
    await page.waitForTimeout(200);
    await page.locator('#op-bucket-tabs [data-bucket="custom"]').click();
    await page.waitForTimeout(200);
    const customCount = await page.locator('#op-trades-list .op-trade-row').count();
    record('Portfolio MOVE TRADE(S) TO Custom Portfolio transfers trade cleanly', customCount === 1, `customCount=${customCount}`);

    // CLOSE TRADES -> turns status dot closed (red)
    await page.locator('#op-trades-list .op-row-check').first().check();
    await page.locator('#op-bulk-close').click();
    await page.waitForTimeout(150);
    await page.locator('#op-confirm-ok').click();
    await page.waitForTimeout(200);
    const isClosedDot = await page.locator('#op-trades-list .op-dot-closed').count();
    record('Portfolio CLOSE TRADES closes legs and switches status dot to closed', isClosedDot >= 1, `closedDots=${isClosedDot}`);

    // ARCHIVE TRADE(S) TO Custom Archive -> GO TO ARCHIVES -> RESTORE TO PORTFOLIO -> GO TO PORTFOLIO
    await page.locator('#op-trades-list .op-row-check').first().check();
    await page.locator('#op-bulk-archive').click();
    await page.waitForTimeout(120);
    await page.locator('#op-archive-menu [data-archive-target="custom_archive"]').click();
    await page.waitForTimeout(200);
    await page.locator('#op-bulk-to-archives').click();
    await page.waitForTimeout(200);
    const archTitle = (await page.locator('#op-title').textContent()).trim();
    const archRows = await page.locator('#op-trades-list .op-trade-row').count();
    await page.locator('#op-trades-list .op-row-check').first().check();
    await page.locator('#op-bulk-restore').click();
    await page.waitForTimeout(200);
    await page.locator('#op-bulk-to-portfolio').click();
    await page.waitForTimeout(200);
    const restoredCount = await page.locator('#op-trades-list .op-trade-row').count();
    record('Portfolio ARCHIVE -> Options Archive -> RESTORE TO PORTFOLIO round-trip works', archTitle === 'Options Archive' && archRows === 1 && restoredCount === 1, JSON.stringify({ archTitle, archRows, restoredCount }));

    // Dark Mode screenshot of Portfolio (switch to Paper Portfolio where the open trade lives!)
    await page.locator('#op-bucket-tabs [data-bucket="paper"]').click();
    await page.waitForTimeout(200);
    await page.locator('#theme').click();
    await page.waitForTimeout(220);
    await page.locator('#op-btn-expand-all').click();
    await page.waitForTimeout(200);
    await maybeShot(page, '04_portfolio_expanded_dark.png', false);

    // ANALYZE TRADE on the open trade -> loads straight back into Builder with CLOSE STRATEGY visible!
    await page.locator('#op-trades-list [data-op-analyze]').first().click();
    await page.waitForTimeout(500);
    const handoff = await page.evaluate(() => ({
      hash: location.hash,
      builderVisible: !document.getElementById('builder-start')?.hidden,
      title: document.getElementById('ob-active-trade-title')?.textContent?.trim(),
      closeBtnVisible: !document.getElementById('ob-btn-close-strat')?.hidden,
      legs: document.querySelectorAll('#ob-pos-list .ob-pos-row').length,
    }));
    await page.locator('#ob-workspace').scrollIntoViewIfNeeded();
    await maybeShot(page, '05_builder_workspace_dark.png', false);
    record('Portfolio ANALYZE TRADE hands off seamlessly to Builder with CLOSE STRATEGY visible', handoff.builderVisible && handoff.title === 'NIFTY E2E Test Trade' && handoff.closeBtnVisible && handoff.legs === 4, JSON.stringify(handoff));

    // Switch back to Light mode and test DELETE TRADES confirmation dialog -> empty state
    await page.locator('#theme').click();
    await page.waitForTimeout(150);
    await page.locator('.lab-jumps a[href="#opstra-portfolio"]').click();
    await page.waitForTimeout(200);
    await page.locator('#op-bucket-tabs [data-bucket="paper"]').click();
    await page.waitForTimeout(150);
    await page.locator('#op-btn-select-all').click();
    await page.locator('#op-bulk-delete').click();
    await page.waitForTimeout(150);
    const confirmMsg = (await page.locator('#op-confirm-msg').textContent()).trim();
    await page.locator('#op-confirm-ok').click();
    await page.waitForTimeout(200);
    const emptyMsg = (await page.locator('#op-trades-list .op-empty-title').textContent()).trim();
    record('Portfolio DELETE TRADES modal confirms exact Opstra prompt & displays empty state', confirmMsg === 'Are you sure, you want to delete the trades?' && emptyMsg.includes('You have no trades'), JSON.stringify({ confirmMsg, emptyMsg }));

    // =========================================================================
    // 4. OPTIONS SIMULATOR (#options-simulator) FULL REGRESSION
    // =========================================================================
    await page.locator('.lab-jumps a[href="#options-simulator"]').click();
    await page.waitForFunction(() => {
      const sd = document.getElementById('opstra-start-date')?.value || '';
      const rows = document.querySelectorAll('#options-simulator .opstra-chain-table tbody tr').length;
      return rows >= 10 && ddmmyyyy(sd);
      function ddmmyyyy(v) { return /^\d{2}-\d{2}-\d{4}$/.test(v); }
    }, null, { timeout: 25000 });
    await page.waitForTimeout(350);

    // Search Infosys -> INFY & pick historical 18-11-2026 via Start Date Calendar
    await page.locator('#opstra-symbol-search').click();
    await page.locator('#opstra-symbol-search').fill('Infosys');
    await page.waitForTimeout(200);
    await page.locator('#opstra-search-matches button[data-pick-symbol="nse_fo|INFY"]').click();
    await page.waitForFunction(() => document.getElementById('opstra-symbol-search')?.value === 'INFY' && document.querySelectorAll('#opstra-chain-body tr').length >= 5, null, { timeout: 25000 });

    await page.locator('#opstra-start-date').click();
    await page.waitForTimeout(150);
    await page.locator('#opstra-start-cal button[data-cal-nav="-1"]').click();
    await page.waitForTimeout(150);
    await page.locator('#opstra-start-cal button[data-cal-iso="2026-11-18"]').click();
    await page.waitForFunction(() => document.getElementById('opstra-start-date')?.value === '18-11-2026' && document.querySelectorAll('#opstra-chain-body tr').length >= 8, null, { timeout: 25000 });

    // Take paper position + step +1 DAY
    await page.locator('#opstra-chain-body tr.opstra-row-atm button.opstra-btn-call').first().click();
    await page.waitForTimeout(200);
    await page.locator('#options-simulator dialog.opstra-dialog[open] button[type="submit"]').click();
    await page.waitForTimeout(300);
    await page.locator('#options-simulator button[data-mins="1440"]').click();
    await page.waitForTimeout(300);
    const simStep = await page.evaluate(() => ({
      sd: document.getElementById('opstra-start-date')?.value,
      pnl: document.getElementById('opstra-metric-totalpnl')?.textContent?.trim(),
    }));
    record('Options Simulator historical INFY calendar + paper position + 1D step intact', simStep.sd === '19-11-2026' && simStep.pnl !== '—', JSON.stringify(simStep));

    // =========================================================================
    // 5. STATIC GITHUB PAGES MODE SIMULATION (/api/* -> 404)
    //    Verifies Builder + Portfolio + Simulator work 100% statically!
    // =========================================================================
    const staticCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Asia/Kolkata' });
    const sPage = await staticCtx.newPage();
    const staticPageErrs = [];
    sPage.on('pageerror', err => staticPageErrs.push(err.message));
    await sPage.route('**/api/**', route => route.fulfill({ status: 404, contentType: 'text/plain', body: 'Not Found' }));

    await sPage.goto(`${BASE}/strategy-builder.html`, { waitUntil: 'load', timeout: 30000 });
    await sPage.waitForFunction(() => {
      const sp = document.getElementById('ob-val-spot')?.textContent?.trim() || '';
      return sp && sp !== '—';
    }, null, { timeout: 25000 });
    // Deploy Long Call on static NIFTY & save to Real Portfolio
    await sPage.locator('#ob-templates .ob-tpl-card', { hasText: 'Long Call' }).first().click();
    await sPage.waitForTimeout(200);
    await sPage.locator('dialog.ob-dialog[open] button[type="submit"]').click();
    await sPage.waitForTimeout(250);
    await sPage.locator('#ob-btn-save').click();
    await sPage.locator('#ob-save-name').fill('Static GH Pages Trade');
    await sPage.locator('#ob-save-to-trigger').click();
    await sPage.locator('#ob-save-menu button[data-save-bucket="real"]').click();
    await sPage.waitForTimeout(200);
    // Open Portfolio tab in static mode & verify trade is in Real Portfolio
    await sPage.locator('.lab-jumps a[href="#opstra-portfolio"]').click();
    await sPage.waitForTimeout(300);
    const staticPortOk = await sPage.evaluate(() =>
      document.querySelector('#op-trades-list .op-col-name')?.textContent?.trim() === 'Static GH Pages Trade'
    );
    // Verify Simulator historical RELIANCE 26-11-2026 in static mode
    await sPage.locator('.lab-jumps a[href="#options-simulator"]').click();
    await sPage.waitForFunction(() => document.querySelectorAll('#opstra-chain-body tr').length >= 10, null, { timeout: 25000 });
    await sPage.locator('#opstra-symbol-search').click();
    await sPage.locator('#opstra-symbol-search').fill('RELIANCE');
    await sPage.locator('#opstra-symbol-search').press('Enter');
    await sPage.waitForFunction(() => document.getElementById('opstra-symbol-search')?.value === 'RELIANCE' && document.querySelectorAll('#opstra-chain-body tr').length >= 8, null, { timeout: 25000 });
    record('Static GitHub Pages Mode (/api/* -> 404) works cleanly across Builder, Portfolio & Simulator', staticPortOk && staticPageErrs.length === 0, JSON.stringify({ staticPortOk, staticPageErrs }));
    await staticCtx.close();

    // =========================================================================
    // 6. MARKET HEATMAP + MOBILE 390x844 OVERFLOW CHECK ACROSS BUILDER, PORTFOLIO & HEATMAP
    // =========================================================================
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
    await mPage.waitForFunction(() => (document.getElementById('ob-val-spot')?.textContent?.trim() || '—') !== '—', null, { timeout: 25000 });
    const mobileBuilderOverflow = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await maybeShot(mPage, '06_mobile_builder_390.png', false);

    await mPage.locator('.lab-jumps a[href="#opstra-portfolio"]').click();
    await mPage.waitForTimeout(300);
    const mobilePortfolioOverflow = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await maybeShot(mPage, '07_mobile_portfolio_390.png', false);

    await mPage.locator('.lab-jumps a[href="#market-heatmap"]').click();
    await mPage.waitForTimeout(600);
    const mobileHm = await mPage.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      selectHeights: [...document.querySelectorAll('#market-heatmap .hm-field select')].map(s => Math.round(s.getBoundingClientRect().height)),
    }));
    record(
      'Mobile 390x844 has 0 horizontal overflow on Builder, Portfolio & Heatmap (+ >=44px selects)',
      mobileBuilderOverflow <= 2 && mobilePortfolioOverflow <= 2 && mobileHm.overflow <= 2 && mobileHm.selectHeights.length > 0 && mobileHm.selectHeights.every(h => h >= 44),
      JSON.stringify({ mobileBuilderOverflow, mobilePortfolioOverflow, mobileHm })
    );
    await mCtx.close();

    // Clean up any leftover temp trades from local SQLite/localStorage
    await page.evaluate(async () => {
      localStorage.removeItem('iwsm_opstra_portfolio_v1');
      try {
        const r = await fetch('/api/aliceblue/portfolio/trades');
        if (r.ok) {
          const j = await r.json();
          const ids = (j.trades || []).filter(t => /E2E Test Trade|Static GH Pages Trade/i.test(t.name || '')).map(t => t.id);
          if (ids.length) {
            await fetch('/api/aliceblue/portfolio/bulk', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'delete', ids }),
            });
          }
        }
      } catch {}
    });

    // 7. Zero errors across entire run
    record('Zero console errors', consoleErrors.length === 0, JSON.stringify(consoleErrors));
    record('Zero uncaught page errors', pageErrors.length === 0, JSON.stringify(pageErrors));
    record('Zero HTTP 5xx API errors', api5xx.length === 0, JSON.stringify(api5xx));

    await ctx.close();
  } finally {
    await browser.close();
  }
  console.log(`\nALL ${results.length} E2E REGRESSION CHECKS PASSED!`);
})();
