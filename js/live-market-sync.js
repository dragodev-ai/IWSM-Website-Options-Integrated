/* IWSM Unified 1-Second Live Market Data Sync Engine
 * Coordinates non-overlapping 1,000ms live quote refreshes across:
 *   - Options Strategy Builder
 *   - Options Simulator (when viewing today's/live snapshot)
 *   - Options Portfolio (live MTM P&L)
 *   - Stock Market Heatmap (WebSocket push + 1s HTTP fallback)
 * Strictly preserves authentic exchange quotes — NEVER fabricates synthetic tick jitter.
 * Supports custom live backend URLs (?api=..., window.IWSM_API_BASE, localStorage) so even
 * static GitHub Pages deployments stream real-time 1s data when pointed at a live backend.
 */
(function (root) {
  'use strict';

  const STORAGE_API_KEY = 'iwsm_live_api_base';
  const STORAGE_ENABLED_KEY = 'iwsm_live_sync_enabled';
  const INTERVAL_MS = 1000;
  const DEFAULT_SNAPSHOT_LABEL = 'Snapshot Mode';

  const subscribers = new Map();
  let customApiBase = '';
  // A ?api= link pointing anywhere other than this computer is never applied silently:
  // it is only pre-filled in the Feed settings so the visitor must confirm it.
  let pendingUrlApiBase = '';
  let resolvedApiBase = '';
  let backendConnected = false;
  let backendProbed = false;
  let probePromise = null;
  let enabled = true;
  let intervalId = null;
  let tickCount = 0;
  let consecutiveErrors = 0;
  let nextAllowedTickAt = 0;
  let lastSource = DEFAULT_SNAPSHOT_LABEL;
  let lastQuoteStamp = '';
  let lastLatencyMs = null;
  let lastSyncWallMs = 0;
  let popoverOpen = false;

  function sanitizeApiUrl(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    try {
      const u = new URL(s);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      return (u.origin + u.pathname).replace(/\/+$/, '');
    } catch {
      return '';
    }
  }

  function isLocalHost() {
    const h = root.location?.hostname || '';
    return /^(127\.0\.0\.1|localhost)$/i.test(h);
  }

  function isGithubPages() {
    return /\.github\.io$/i.test(root.location?.hostname || '');
  }

  function isFileProto() {
    return root.location?.protocol === 'file:';
  }

  // Load initial API base from ?api=, window.IWSM_API_BASE, or localStorage
  (function initConfig() {
    try {
      const params = new URLSearchParams(root.location?.search || '');
      if (params.has('api')) {
        const raw = (params.get('api') || '').trim();
        if (raw.toLowerCase() === 'reset' || raw === '') {
          root.localStorage.removeItem(STORAGE_API_KEY);
          customApiBase = '';
        } else {
          const clean = sanitizeApiUrl(raw);
          if (clean && /^(127\.0\.0\.1|localhost)$/i.test(new URL(clean).hostname)) {
            customApiBase = clean;
          } else if (clean) {
            pendingUrlApiBase = clean;
          }
        }
      }
      if (!customApiBase && root.IWSM_API_BASE) {
        customApiBase = sanitizeApiUrl(root.IWSM_API_BASE);
      }
      if (!customApiBase) {
        customApiBase = sanitizeApiUrl(root.localStorage.getItem(STORAGE_API_KEY) || '');
      }
      const savedEnabled = root.localStorage.getItem(STORAGE_ENABLED_KEY);
      if (savedEnabled === '0' || savedEnabled === 'false') enabled = false;
    } catch {}
    if (customApiBase) resolvedApiBase = customApiBase;
  })();

  function getIstParts() {
    const now = new Date(Date.now() + 19800000);
    const day = now.getUTCDay(); // 0 Sun .. 6 Sat
    const hh = now.getUTCHours();
    const mm = now.getUTCMinutes();
    const ss = now.getUTCSeconds();
    const mins = hh * 60 + mm;
    const isWeekday = day >= 1 && day <= 5;
    let session = 'CLOSED';
    if (isWeekday && mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30) session = 'OPEN';
    else if (isWeekday && mins >= 9 * 60 && mins < 9 * 60 + 15) session = 'PRE-OPEN';
    const clock = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')} IST`;
    const isoDate = now.toISOString().slice(0, 10);
    return { session, isOpen: session === 'OPEN', clock, isoDate };
  }

  async function testEndpoint(base) {
    const clean = base === '' ? '' : sanitizeApiUrl(base);
    if (base !== '' && !clean) return { ok: false, error: 'Enter a valid http:// or https:// URL.' };
    const t0 = performance.now();
    const paths = ['/api/aliceblue/health', '/api/heatmap/status'];
    try {
      const winner = await Promise.any(
        paths.map(async path => {
          const r = await fetch(clean + path, {
            credentials: clean ? 'omit' : 'same-origin',
            signal: AbortSignal.timeout(2500),
            cache: 'no-store',
          });
          const ct = (r.headers.get('content-type') || '').toLowerCase();
          if (r.ok && ct.includes('application/json')) {
            return { ok: true, latencyMs: Math.round(performance.now() - t0), path };
          }
          throw new Error('non-json');
        })
      );
      return winner;
    } catch {
      return { ok: false, error: 'Could not reach /api/aliceblue/health or /api/heatmap/status (check server & CORS).' };
    }
  }

  async function probeBackend(force = false) {
    if (backendProbed && !force) return { connected: backendConnected, apiBase: resolvedApiBase };
    if (probePromise && !force) return probePromise;
    probePromise = (async () => {
      const candidates = [];
      if (customApiBase) candidates.push(customApiBase);
      if (isLocalHost()) candidates.push('');
      else if (isFileProto()) candidates.push('http://127.0.0.1:4174', 'http://localhost:4174');
      else if (isGithubPages()) {
        if (!customApiBase) candidates.push('http://127.0.0.1:4174');
      } else candidates.push('');

      for (const cand of candidates) {
        const res = await testEndpoint(cand);
        if (res.ok) {
          resolvedApiBase = cand;
          backendConnected = true;
          backendProbed = true;
          consecutiveErrors = 0;
          lastLatencyMs = res.latencyMs;
          lastSource = cand ? new URL(cand).host : 'Live Exchange Backend';
          if (cand && cand === customApiBase) {
            try { root.localStorage.setItem(STORAGE_API_KEY, cand); } catch {}
          }
          renderBar();
          notifyApiChange();
          return { connected: true, apiBase: resolvedApiBase };
        }
      }
      backendConnected = false;
      backendProbed = true;
      resolvedApiBase = '';
      if (!lastQuoteStamp) lastSource = DEFAULT_SNAPSHOT_LABEL;
      renderBar();
      return { connected: false, apiBase: resolvedApiBase };
    })().finally(() => {
      probePromise = null;
    });
    return probePromise;
  }

  function notifyApiChange() {
    try {
      root.dispatchEvent(new CustomEvent('iwsm:live-api-changed', {
        detail: { apiBase: resolvedApiBase, connected: backendConnected, customApiBase },
      }));
    } catch {}
  }

  async function setApiBase(rawUrl) {
    const trimmed = String(rawUrl ?? '').trim();
    if (!trimmed) {
      customApiBase = '';
      pendingUrlApiBase = '';
      resolvedApiBase = '';
      backendConnected = false;
      backendProbed = false;
      try { root.localStorage.removeItem(STORAGE_API_KEY); } catch {}
      await probeBackend(true);
      notifyApiChange();
      return { ok: true, cleared: true, connected: backendConnected };
    }
    const clean = sanitizeApiUrl(trimmed);
    if (!clean) {
      return { ok: false, error: 'Enter a valid http:// or https:// backend URL.' };
    }
    const check = await testEndpoint(clean);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }
    customApiBase = clean;
    pendingUrlApiBase = '';
    resolvedApiBase = clean;
    backendConnected = true;
    backendProbed = true;
    consecutiveErrors = 0;
    lastLatencyMs = check.latencyMs;
    lastSource = new URL(clean).host;
    try { root.localStorage.setItem(STORAGE_API_KEY, clean); } catch {}
    renderBar();
    notifyApiChange();
    refreshNow(true);
    return { ok: true, apiBase: clean, latencyMs: check.latencyMs };
  }

  function register(id, handler, opts = {}) {
    if (!id || typeof handler !== 'function') return () => {};
    subscribers.set(id, {
      id,
      handler,
      isVisible: typeof opts.isVisible === 'function' ? opts.isVisible : () => true,
      needsBackend: opts.needsBackend !== false,
      inFlight: false,
      lastRunAt: 0,
      lastError: null,
    });
    return () => subscribers.delete(id);
  }

  function reportUpdate(info = {}) {
    if (info.source) lastSource = String(info.source);
    if (info.quoteStamp) lastQuoteStamp = String(info.quoteStamp);
    if (Number.isFinite(info.latencyMs)) lastLatencyMs = Math.round(info.latencyMs);
    if (info.live === true) {
      backendConnected = true;
      consecutiveErrors = 0;
      lastSyncWallMs = Date.now();
    }
    if (info.tick === true) {
      tickCount++;
      pulseDot();
    }
    renderBar();
  }

  function pulseDot() {
    const pill = document.getElementById('ils-pill');
    if (!pill) return;
    pill.classList.add('is-ticking');
    setTimeout(() => pill.classList.remove('is-ticking'), 220);
  }

  let reprobeFails = 0;
  async function runTick(manual = false) {
    const now = Date.now();
    if (!manual) {
      if (!enabled || document.hidden) return;
      if (now < nextAllowedTickAt) return;
      if (!backendConnected) {
        // Bounded exponential backoff when offline so simulated-offline/local stopped servers never spam console errors
        const reprobeDelay = 10000 * Math.pow(2, Math.min(3, reprobeFails));
        if (backendProbed && reprobeFails < 3 && (isLocalHost() || isFileProto() || Boolean(customApiBase)) && now - lastSyncWallMs > reprobeDelay) {
          lastSyncWallMs = now;
          probeBackend(true).then(res => {
            if (res?.connected) reprobeFails = 0;
            else reprobeFails++;
          }).catch(() => { reprobeFails++; });
        }
        return;
      }
    }

    const jobs = [];
    for (const sub of subscribers.values()) {
      if (sub.inFlight) continue;
      if (!manual && !sub.isVisible()) continue;
      if (!manual && sub.needsBackend && !backendConnected) continue;
      sub.inFlight = true;
      sub.lastRunAt = now;
      const t0 = performance.now();
      jobs.push(
        Promise.resolve()
          .then(() => sub.handler({ manual, tick: tickCount + 1, apiBase: resolvedApiBase }))
          .then(res => {
            sub.lastError = null;
            const elapsed = Math.round(performance.now() - t0);
            if (res && typeof res === 'object') {
              if (res.source) lastSource = String(res.source);
              if (res.quoteStamp) lastQuoteStamp = String(res.quoteStamp);
              if (res.skipped) return;
              if (res.live === false && !backendConnected) return;
            }
            lastLatencyMs = elapsed;
            lastSyncWallMs = Date.now();
            consecutiveErrors = 0;
            nextAllowedTickAt = 0;
          })
          .catch(err => {
            sub.lastError = err?.message || String(err);
            consecutiveErrors++;
            const backoff = Math.min(15000, 1000 * Math.pow(2, Math.min(4, consecutiveErrors)));
            nextAllowedTickAt = Date.now() + backoff;
          })
          .finally(() => {
            sub.inFlight = false;
          })
      );
    }

    if (jobs.length) {
      tickCount++;
      pulseDot();
      await Promise.allSettled(jobs);
      renderBar();
    }
  }

  async function refreshNow(manual = true) {
    if (manual) reprobeFails = 0;
    if (!backendConnected) {
      const res = await probeBackend(true);
      if (res?.connected) reprobeFails = 0;
    }
    return runTick(manual);
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    try { root.localStorage.setItem(STORAGE_ENABLED_KEY, enabled ? '1' : '0'); } catch {}
    if (enabled) {
      consecutiveErrors = 0;
      nextAllowedTickAt = 0;
      runTick(false);
    }
    renderBar();
    try { root.dispatchEvent(new CustomEvent('iwsm:live-sync-toggled', { detail: { enabled } })); } catch {}
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function mountBar() {
    const host = document.getElementById('iwsm-live-bar');
    if (!host || host.dataset.mounted === '1') return;
    host.dataset.mounted = '1';
    host.className = 'iwsm-live-bar';
    host.innerHTML = `
      <span class="ils-pill" id="ils-pill" data-state="snapshot">
        <span class="ils-dot" aria-hidden="true"></span>
        <span id="ils-pill-text">CHECKING FEED…</span>
      </span>
      <span class="ils-meta">
        <span class="ils-clock" id="ils-clock">--:--:-- IST</span>
        <span class="ils-sep" aria-hidden="true">·</span>
        <span id="ils-source">Initializing…</span>
        <span id="ils-latency-wrap" hidden><span class="ils-sep" aria-hidden="true">·</span> <span id="ils-latency"></span></span>
      </span>
      <span class="ils-actions">
        <button type="button" class="ils-btn is-active" id="ils-btn-toggle" title="Toggle automatic 1-second refresh">Auto 1s: ON</button>
        <button type="button" class="ils-btn" id="ils-btn-refresh" title="Refresh quotes now">↻ Sync</button>
        <button type="button" class="ils-btn ils-btn-connect" id="ils-btn-settings" aria-expanded="false" aria-controls="ils-popover" title="Configure live 1-second backend URL">Feed</button>
      </span>
      <div class="ils-popover" id="ils-popover" hidden role="dialog" aria-label="Live Market Feed Settings">
        <div class="ils-pop-head">
          <h3>Live 1-Second Market Feed</h3>
          <button type="button" class="ils-pop-close" id="ils-pop-close" aria-label="Close">×</button>
        </div>
        <p class="ils-pop-desc" id="ils-pop-desc">
          Auto-refresh runs every <strong>1 second</strong> with authentic exchange quotes (no simulated ticks) whenever connected to the IWSM live backend.
        </p>
        <div class="ils-pop-stats" id="ils-pop-stats">
          <div>Status<strong id="ils-st-mode">—</strong></div>
          <div>Market Session<strong id="ils-st-session">—</strong></div>
          <div>Quote Stamp<strong id="ils-st-stamp">—</strong></div>
          <div>Sync Ticks<strong id="ils-st-ticks">0</strong></div>
        </div>
        <label class="ils-pop-label" for="ils-api-input">Live Backend URL (Optional)</label>
        <div class="ils-pop-row">
          <input type="url" class="ils-pop-input" id="ils-api-input" placeholder="https://your-iwsm-api.onrender.com or http://127.0.0.1:4174" value="${esc(customApiBase)}">
          <button type="button" class="ils-btn ils-btn-connect" id="ils-btn-save">Connect</button>
        </div>
        <div class="ils-pop-row" style="justify-content:space-between;align-items:center;margin-bottom:2px;flex-wrap:wrap;">
          <button type="button" class="ils-btn" id="ils-btn-local" title="Connect to local IWSM live server on port 4174">Use Local (127.0.0.1:4174)</button>
          <button type="button" class="ils-btn" id="ils-btn-clear">Reset to Auto</button>
        </div>
        <div class="ils-pop-msg" id="ils-pop-msg" role="status"></div>
        <p class="ils-pop-hint">
          <strong>Why Snapshot Mode on GitHub Pages?</strong> Exchange APIs block direct cross-origin browser requests and GitHub Pages only hosts static files.
          Run <code>node tools/local-preview.cjs</code> locally (open <code>http://127.0.0.1:4174</code>) or host <code>backend/aliceblue</code> with
          <code>IWSM_ALLOWED_ORIGINS=${esc(root.location?.origin || 'https://dragodev-ai.github.io')}</code> and paste its URL above.
        </p>
      </div>
    `;

    const pop = document.getElementById('ils-popover');
    const settingsBtn = document.getElementById('ils-btn-settings');
    const setPop = open => {
      popoverOpen = Boolean(open);
      if (pop) pop.hidden = !popoverOpen;
      if (settingsBtn) settingsBtn.setAttribute('aria-expanded', String(popoverOpen));
      if (popoverOpen) {
        const inp = document.getElementById('ils-api-input');
        const msg = document.getElementById('ils-pop-msg');
        if (inp) inp.value = customApiBase || pendingUrlApiBase || '';
        if (msg) {
          if (!customApiBase && pendingUrlApiBase) {
            msg.className = 'ils-pop-msg';
            msg.textContent = 'A link suggested this data server. Click Connect only if you trust it.';
          } else {
            msg.className = 'ils-pop-msg';
            msg.textContent = '';
          }
        }
        renderBar();
      }
    };

    document.getElementById('ils-btn-toggle')?.addEventListener('click', () => setEnabled(!enabled));
    document.getElementById('ils-btn-refresh')?.addEventListener('click', () => refreshNow(true));
    settingsBtn?.addEventListener('click', e => { e.stopPropagation(); setPop(!popoverOpen); });
    document.getElementById('ils-pop-close')?.addEventListener('click', () => setPop(false));
    document.getElementById('ils-btn-save')?.addEventListener('click', async () => {
      const inp = document.getElementById('ils-api-input');
      const msg = document.getElementById('ils-pop-msg');
      const val = (inp?.value || '').trim();
      if (!val) {
        if (msg) { msg.className = 'ils-pop-msg err'; msg.textContent = 'Paste a backend URL first, or click Reset to Auto.'; }
        return;
      }
      if (msg) { msg.className = 'ils-pop-msg'; msg.textContent = 'Testing connection…'; }
      const res = await setApiBase(val);
      if (msg) {
        if (res.ok && !res.cleared) {
          msg.className = 'ils-pop-msg ok';
          msg.textContent = `Connected in ${res.latencyMs ?? 0}ms — live 1s sync active.`;
        } else {
          msg.className = 'ils-pop-msg err';
          msg.textContent = res.error || 'Connection failed.';
        }
      }
    });
    document.getElementById('ils-btn-local')?.addEventListener('click', () => {
      const inp = document.getElementById('ils-api-input');
      if (inp) inp.value = 'http://127.0.0.1:4174';
      document.getElementById('ils-btn-save')?.click();
    });
    document.getElementById('ils-btn-clear')?.addEventListener('click', async () => {
      const inp = document.getElementById('ils-api-input');
      const msg = document.getElementById('ils-pop-msg');
      if (inp) inp.value = '';
      await setApiBase('');
      if (msg) {
        msg.className = 'ils-pop-msg ok';
        msg.textContent = backendConnected ? 'Reset — using local backend automatically.' : 'Reset to automatic detection (Snapshot Mode).';
      }
    });
    document.addEventListener('click', e => {
      if (popoverOpen && !host.contains(e.target)) setPop(false);
    });
    document.addEventListener('keydown', e => {
      if (popoverOpen && e.key === 'Escape') setPop(false);
    });

    renderBar();
  }

  function renderBar() {
    const pill = document.getElementById('ils-pill');
    const pillText = document.getElementById('ils-pill-text');
    const clockEl = document.getElementById('ils-clock');
    const srcEl = document.getElementById('ils-source');
    const latWrap = document.getElementById('ils-latency-wrap');
    const latEl = document.getElementById('ils-latency');
    const toggleBtn = document.getElementById('ils-btn-toggle');
    const settingsBtn = document.getElementById('ils-btn-settings');
    if (!pill) return;

    const ist = getIstParts();
    if (clockEl) clockEl.textContent = ist.clock;

    let state = 'snapshot';
    let label = 'SNAPSHOT';
    if (!backendProbed) {
      state = 'closed';
      label = 'CONNECTING…';
    } else if (backendConnected && consecutiveErrors >= 2) {
      state = 'reconnecting';
      label = 'RECONNECTING';
    } else if (backendConnected && ist.isOpen) {
      state = 'live';
      label = enabled ? 'LIVE · 1S' : 'LIVE · PAUSED';
    } else if (backendConnected) {
      state = 'closed';
      label = enabled ? 'MARKET CLOSED · 1S' : 'MARKET CLOSED';
    } else {
      state = 'snapshot';
      const dm = String(lastQuoteStamp || '').match(/(\d{4}-\d{2}-\d{2}|\d{1,2}-[A-Za-z]{3}-\d{4})/);
      label = dm ? 'SNAPSHOT · ' + dm[1] : 'SNAPSHOT MODE';
    }

    pill.dataset.state = state;
    if (pillText) pillText.textContent = label;
    if (srcEl) {
      srcEl.textContent = backendConnected
        ? lastSource
        : 'Static snapshot — click Connect Live for 1s';
    }
    if (latWrap && latEl) {
      if (backendConnected && Number.isFinite(lastLatencyMs)) {
        latWrap.hidden = false;
        latEl.textContent = lastLatencyMs + 'ms';
      } else {
        latWrap.hidden = true;
      }
    }
    if (toggleBtn) {
      toggleBtn.textContent = enabled ? 'Auto 1s: ON' : 'Auto 1s: OFF';
      toggleBtn.classList.toggle('is-active', enabled);
      toggleBtn.setAttribute('aria-pressed', String(enabled));
    }
    if (settingsBtn) {
      settingsBtn.textContent = backendConnected ? 'Feed ⚙' : 'Connect Live';
      settingsBtn.classList.toggle('ils-btn-connect', !backendConnected);
    }

    if (popoverOpen) {
      const m = document.getElementById('ils-st-mode');
      const s = document.getElementById('ils-st-session');
      const st = document.getElementById('ils-st-stamp');
      const tk = document.getElementById('ils-st-ticks');
      if (m) m.textContent = backendConnected ? 'Connected (Live API)' : 'Static Snapshot (No API)';
      if (s) s.textContent = ist.session + ' (09:15–15:30 IST)';
      if (st) st.textContent = lastQuoteStamp || (backendConnected ? ist.clock : 'Cached bundle');
      if (tk) tk.textContent = String(tickCount);
    }
  }

  function start() {
    mountBar();
    probeBackend(false).then(res => {
      if (res.connected && enabled) runTick(false);
    });
    if (intervalId) clearInterval(intervalId);
    intervalId = setInterval(() => {
      const clockEl = document.getElementById('ils-clock');
      if (clockEl) clockEl.textContent = getIstParts().clock;
      runTick(false);
    }, INTERVAL_MS);

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && enabled && backendConnected) {
        runTick(false);
      }
    });
    root.addEventListener('iwsm:lab-view-changed', () => {
      if (enabled && backendConnected) runTick(false);
    });
  }

  root.IWSMLiveSync = {
    INTERVAL_MS,
    getApiBase: () => resolvedApiBase,
    getCustomApiBase: () => customApiBase,
    hasLiveBackend: () => backendConnected,
    hasCustomOrLocal: () => Boolean(customApiBase || isLocalHost() || isFileProto()),
    isEnabled: () => enabled,
    setEnabled,
    setApiBase,
    probeBackend,
    register,
    reportUpdate,
    refreshNow,
    getStatus: () => ({
      connected: backendConnected,
      probed: backendProbed,
      apiBase: resolvedApiBase,
      customApiBase,
      enabled,
      intervalMs: INTERVAL_MS,
      tickCount,
      lastSource,
      lastQuoteStamp,
      lastLatencyMs,
      ...getIstParts(),
    }),
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(window);
