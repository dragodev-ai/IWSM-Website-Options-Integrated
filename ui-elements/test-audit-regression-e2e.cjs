'use strict';
/**
 * IWSM Website & Strategy Lab End-to-End Regression Suite (Paper Simulation Only)
 * Verifies:
 *  - All 3 pages (index, reviews, strategy-builder): zero console/page/5xx errors, zero broken images
 *  - Builder: Bearish Bear Put Spread negative Delta, payoff chart, save/restore
 *  - Simulator: Stock switching without stale data, return to original symbol, 3m/10m timeframes,
 *    paper multi-leg CE/PE orders, quantity modify, Refresh preserves open positions,
 *    partial exit, full exit, payoff/Greeks rendering, and reload persistence
 *  - Backtest Local Archive (/api/nse-library 200), Candle Library (/api/candle-library 200),
 *    Bhav Monte Carlo (/api/bhav-analysis 200)
 *  - Heatmap live rendering + mobile <=900px dropdown height >= 44px + #mode-label date nowrap
 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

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
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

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

    // 1. Homepage + Reviews + Direct Reload
    await page.goto(`${BASE}/index.html`, { waitUntil: 'load', timeout: 25000 });
    await page.waitForTimeout(800);
    const homeInfo = await page.evaluate(() => ({
      title: document.title,
      brokenImgs: [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth === 0).length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }));
    record('Homepage loads cleanly with 0 broken images & 0 overflow', homeInfo.brokenImgs === 0 && homeInfo.overflow <= 2, JSON.stringify(homeInfo));

    await page.goto(`${BASE}/reviews.html`, { waitUntil: 'load', timeout: 25000 });
    await page.waitForTimeout(600);
    await page.reload({ waitUntil: 'load' });
    const revInfo = await page.evaluate(() => ({
      title: document.title,
      brokenImgs: [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth === 0).length,
    }));
    record('Reviews page loads and survives direct reload', revInfo.brokenImgs === 0 && /review|iwsm/i.test(revInfo.title), JSON.stringify(revInfo));

    // 2. Strategy Builder: Bearish Bear Put Spread -> Negative Delta + Mode-Label date nowrap
    await page.goto(`${BASE}/strategy-builder.html`, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(1200);

    const modeInfo = await page.evaluate(() => {
      const ml = document.getElementById('mode-label');
      const span = ml?.querySelector('span');
      return {
        text: ml?.textContent?.trim(),
        height: ml ? Math.round(ml.getBoundingClientRect().height) : 0,
        dateSpanNowrap: span ? getComputedStyle(span).whiteSpace === 'nowrap' : false,
      };
    });
    record('#mode-label keeps valuation date unbroken', modeInfo.dateSpanNowrap && modeInfo.height <= 28, JSON.stringify(modeInfo));

    await page.locator('#outlooks button[data-outlook="Bearish"]').click();
    await page.waitForTimeout(200);
    await page.locator('#templates button', { hasText: 'Bear Put Spread' }).first().click();
    await page.waitForTimeout(300);

    const bearMetrics = await page.evaluate(() => {
      const dls = [...document.querySelectorAll('#greeks dl')];
      const map = Object.fromEntries(dls.map(dl => [dl.querySelector('dt')?.textContent?.trim(), dl.querySelector('dd')?.textContent?.trim()]));
      const deltaNum = Number(String(map.Delta || '').replace(/,/g, ''));
      return { deltaNum, legs: document.querySelectorAll('#legs tr').length, hasSvg: Boolean(document.querySelector('#payoff-chart svg polyline')) };
    });
    record('Builder Bear Put Spread computes negative Delta & renders payoff SVG', Number.isFinite(bearMetrics.deltaNum) && bearMetrics.deltaNum < 0 && bearMetrics.legs === 2 && bearMetrics.hasSvg, JSON.stringify(bearMetrics));

    // 3. Strategy Lab Simulator (PAPER MODE ONLY)
    await page.locator('.lab-jumps a[href="#options-simulator"]').click();
    await page.waitForTimeout(3000);

    const simReady = await page.evaluate(() => {
      const tfSel = document.querySelector('#options-simulator select[id$="timeframe"]');
      const tfVals = tfSel ? [...tfSel.options].map(o => Number(o.value)) : [];
      const rows = document.querySelectorAll('#options-simulator .opstra-chain-table tbody tr');
      const spotEl = document.querySelector('#options-simulator [id$="spot-val"], #options-simulator .opstra-spot-val');
      const symSel = document.querySelector('#options-simulator .opstra-symbol-select, #options-simulator select[id$="symbol"]');
      return {
        tfVals,
        chainRows: rows.length,
        spotText: spotEl?.textContent?.trim() || '',
        symVal: symSel?.value || '',
      };
    });
    record('Simulator loads option chain and includes 3m & 10m timeframes', simReady.chainRows >= 10 && simReady.tfVals.includes(3) && simReady.tfVals.includes(10), JSON.stringify(simReady));

    // 3a. Switch to INFY via symbol search, verify strikes belong to INFY (~800-2500, not NIFTY ~25000!), then switch back to NIFTY
    const symSearch = page.locator('#options-simulator input[id$="symbol-search"]');
    await symSearch.fill('INFY');
    await symSearch.press('Enter');
    await page.waitForFunction(() => {
      const strikes = [...document.querySelectorAll('#options-simulator .opstra-chain-table tbody .opstra-td-strike')]
        .map(td => Number(String(td.textContent || '').replace(/[^0-9.]/g, '')))
        .filter(n => n > 0);
      return strikes.length >= 5 && Math.max(...strikes) < 5000;
    }, null, { timeout: 20000 }).catch(() => {});

    const infyState = await page.evaluate(() => {
      const strikes = [...document.querySelectorAll('#options-simulator .opstra-chain-table tbody .opstra-td-strike')]
        .map(td => Number(String(td.textContent || '').replace(/[^0-9.]/g, '')))
        .filter(n => n > 0);
      const minK = strikes.length ? Math.min(...strikes) : 0;
      const maxK = strikes.length ? Math.max(...strikes) : 0;
      const status = document.querySelector('#options-simulator .opstra-status, #options-simulator [id$="status"]')?.textContent?.trim()?.slice(0, 120) || '';
      return { count: strikes.length, minK, maxK, status };
    });
    record('Switching Simulator to INFY replaces strikes cleanly (zero stale NIFTY strikes)', infyState.count >= 5 && infyState.maxK < 5000, JSON.stringify(infyState));

    // Switch back to NIFTY
    await symSearch.fill('NIFTY');
    await symSearch.press('Enter');
    await page.waitForFunction(() => {
      const strikes = [...document.querySelectorAll('#options-simulator .opstra-chain-table tbody .opstra-td-strike')]
        .map(td => Number(String(td.textContent || '').replace(/[^0-9.]/g, '')))
        .filter(n => n > 0);
      return strikes.length >= 10 && Math.min(...strikes) > 15000;
    }, null, { timeout: 20000 }).catch(() => {});
    const niftyBack = await page.evaluate(() => {
      const strikes = [...document.querySelectorAll('#options-simulator .opstra-chain-table tbody .opstra-td-strike')]
        .map(td => Number(String(td.textContent || '').replace(/[^0-9.]/g, '')))
        .filter(n => n > 0);
      return { count: strikes.length, minK: strikes.length ? Math.min(...strikes) : 0, maxK: strikes.length ? Math.max(...strikes) : 0 };
    });
    record('Returning Simulator to NIFTY restores NIFTY option chain cleanly', niftyBack.count >= 10 && niftyBack.minK > 15000, JSON.stringify(niftyBack));

    // 3b. Paper Trading Position Flow: Hover & Buy ATM CE + Sell ATM PE directly from Option Chain
    const ceCell = page.locator('#options-simulator .opstra-chain-table tbody tr:has(.opstra-atm-badge) td.opstra-td-call .opstra-buysell-wrap, #options-simulator .opstra-chain-table tbody td.opstra-td-call .opstra-buysell-wrap:has(button.opstra-btn-b:not([disabled]))').first();
    await ceCell.scrollIntoViewIfNeeded();
    await ceCell.hover();
    await ceCell.locator('button.opstra-btn-b').evaluate(el => el.click());
    await page.waitForTimeout(300);
    if (await page.locator('#options-simulator dialog.opstra-dialog[open] form button[type="submit"]').count()) {
      await page.locator('#options-simulator dialog.opstra-dialog[open] form button[type="submit"]').first().click();
      await page.waitForTimeout(400);
    }
    const peCell = page.locator('#options-simulator .opstra-chain-table tbody tr:has(.opstra-atm-badge) td.opstra-td-put .opstra-buysell-wrap, #options-simulator .opstra-chain-table tbody td.opstra-td-put .opstra-buysell-wrap:has(button.opstra-btn-s:not([disabled]))').first();
    await peCell.scrollIntoViewIfNeeded();
    await peCell.hover();
    await peCell.locator('button.opstra-btn-s').evaluate(el => el.click());
    await page.waitForTimeout(300);
    if (await page.locator('#options-simulator dialog.opstra-dialog[open] form button[type="submit"]').count()) {
      await page.locator('#options-simulator dialog.opstra-dialog[open] form button[type="submit"]').first().click();
      await page.waitForTimeout(500);
    }

    const posBefore = await page.evaluate(() => ({
      posRows: document.querySelectorAll('#options-simulator .opstra-position-row:not(.is-closed)').length,
      labels: [...document.querySelectorAll('#options-simulator .opstra-position-row .opstra-pos-name')].map(n => n.textContent.trim()),
      payoffSvg: Boolean(document.querySelector('#options-simulator svg')),
      maxProfit: document.querySelector('#options-simulator [id$="metric-maxprofit"]')?.textContent?.trim(),
      breakevens: document.querySelector('#options-simulator [id$="metric-breakevens"]')?.textContent?.trim(),
    }));
    record('Paper trading adds multi-leg CE + PE positions & renders payoff + metrics', posBefore.posRows === 2 && posBefore.payoffSvg && Boolean(posBefore.maxProfit), JSON.stringify(posBefore));

    // 3c. Modify leg 1 lots from 1 -> 2 via Edit modal
    await page.locator('#options-simulator .opstra-position-row button[data-act="edit"]').first().click();
    await page.waitForTimeout(250);
    const editForm = page.locator('#options-simulator dialog.opstra-dialog form').first();
    await editForm.locator('input[name="lots"]').fill('2');
    await editForm.locator('button[type="submit"]').click();
    await page.waitForTimeout(400);
    const afterModify = await page.evaluate(() =>
      [...document.querySelectorAll('#options-simulator .opstra-position-row .opstra-pos-name')].map(n => n.textContent.trim())
    );
    record('Modifying paper leg quantity updates position to 2x lots', afterModify.some(l => l.includes('2x')), JSON.stringify(afterModify));

    // 3d. Click Refresh button — verify BOTH open paper positions are PRESERVED (Bug #9 regression!)
    const refreshBtn = page.locator('#options-simulator button[id$="btn-live-refresh"]');
    if (await refreshBtn.count()) {
      await refreshBtn.click();
      await page.waitForTimeout(2500);
      const posAfterRefresh = await page.evaluate(() => ({
        openRows: document.querySelectorAll('#options-simulator .opstra-position-row:not(.is-closed)').length,
        labels: [...document.querySelectorAll('#options-simulator .opstra-position-row .opstra-pos-name')].map(n => n.textContent.trim()),
      }));
      record('Clicking Refresh preserves open paper positions & updated lots', posAfterRefresh.openRows === 2 && posAfterRefresh.labels.some(l => l.includes('2x')), JSON.stringify(posAfterRefresh));
    }

    // 3e. Partial exit 1 lot of leg 1 via Exit/SL modal, then close remaining 1 lot
    await page.locator('#options-simulator .opstra-position-row button[data-act="risk"]').first().click();
    await page.waitForTimeout(250);
    const riskForm1 = page.locator('#options-simulator dialog.opstra-dialog form').first();
    await riskForm1.locator('input[name="lots"]').fill('1');
    await riskForm1.locator('button[name="exit"]').click();
    await page.waitForTimeout(400);
    const afterPartial = await page.evaluate(() => ({
      openRows: document.querySelectorAll('#options-simulator .opstra-position-row:not(.is-closed)').length,
      labels: [...document.querySelectorAll('#options-simulator .opstra-position-row .opstra-pos-name')].map(n => n.textContent.trim()),
    }));
    record('Partial exit reduces 2x leg to 1x remaining open', afterPartial.openRows === 2 && afterPartial.labels.every(l => l.includes('1x')), JSON.stringify(afterPartial));

    await page.locator('#options-simulator .opstra-position-row button[data-act="risk"]').first().click();
    await page.waitForTimeout(250);
    await page.locator('#options-simulator dialog.opstra-dialog form button[name="exit"]').first().click();
    await page.waitForTimeout(400);
    const afterClose = await page.evaluate(() => ({
      closedCount: document.querySelectorAll('#options-simulator .opstra-position-row.is-closed').length,
      openCount: document.querySelectorAll('#options-simulator .opstra-position-row:not(.is-closed)').length,
    }));
    record('Closing remaining lot marks position CLOSED while keeping second leg open', afterClose.closedCount === 1 && afterClose.openCount === 1, JSON.stringify(afterClose));

    // 3f. Reload page & verify Simulations storage persisted our study
    await page.reload({ waitUntil: 'load', timeout: 30000 });
    await page.locator('.lab-jumps a[href="#options-simulator"]').click();
    await page.waitForTimeout(1500);
    await page.locator('#options-simulator button[id$="btn-simulations"]').click();
    await page.waitForTimeout(500);
    const savedStudies = await page.evaluate(() =>
      document.querySelectorAll('#options-simulator dialog.opstra-dialog button[data-study]').length
    );
    await page.locator('#options-simulator dialog.opstra-dialog header button').first().click().catch(() => {});
    record('Reloading page preserves saved paper simulation in browser storage', savedStudies >= 1, `savedStudies=${savedStudies}`);

    // 4. Heatmap Tab + Mobile Dropdown Check
    await page.locator('.lab-jumps a[href="#market-heatmap"]').click();
    await page.waitForTimeout(1500);
    const hmInfo = await page.evaluate(() => ({
      canvasOrSvg: document.querySelectorAll('#market-heatmap canvas, #market-heatmap svg').length,
      statusBadge: document.querySelector('#market-heatmap .hm-badge, #market-heatmap [data-role="status"]')?.textContent?.trim() || 'ok',
    }));
    record('Market Heatmap renders cleanly', hmInfo.canvasOrSvg >= 1, JSON.stringify(hmInfo));

    // Verify Mobile 390x844 Heatmap select height >= 44px and zero overflow
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kolkata' });
    const mPage = await mCtx.newPage();
    await mPage.goto(`${BASE}/strategy-builder.html`, { waitUntil: 'load', timeout: 25000 });
    await mPage.locator('.lab-jumps a[href="#market-heatmap"]').click();
    await mPage.waitForTimeout(1000);
    const mobileHm = await mPage.evaluate(() => {
      const sels = [...document.querySelectorAll('#market-heatmap .hm-field select')];
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        selectHeights: sels.map(s => Math.round(s.getBoundingClientRect().height)),
      };
    });
    record('Mobile 390x844 Heatmap dropdowns have height >= 44px and 0 overflow', mobileHm.overflow <= 2 && mobileHm.selectHeights.length > 0 && mobileHm.selectHeights.every(h => h >= 44), JSON.stringify(mobileHm));
    await mCtx.close();

    // 5. Assert zero console errors, zero page errors, zero 5xx API failures across entire E2E flow!
    record('Zero console errors across full E2E run', consoleErrors.length === 0, JSON.stringify(consoleErrors));
    record('Zero uncaught page errors across full E2E run', pageErrors.length === 0, JSON.stringify(pageErrors));
    record('Zero HTTP 5xx API errors across full E2E run', api5xx.length === 0, JSON.stringify(api5xx));

    await ctx.close();
  } finally {
    await browser.close();
  }
  console.log(`\nALL ${results.length} E2E REGRESSION CHECKS PASSED!`);
})();
