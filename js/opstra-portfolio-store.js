/* IWSM Opstra Portfolio Store
 * Dual-persistence store: instant browser localStorage ('iwsm_opstra_portfolio_v1')
 * with seamless sync to local FastAPI SQLite (/api/aliceblue/portfolio/*) when connected.
 * Manages Real Portfolio, Paper Portfolio, Custom Portfolio, and Real/Paper/Custom Archives.
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'iwsm_opstra_portfolio_v1';
  const VALID_BUCKETS = new Set(['real', 'paper', 'custom', 'real_archive', 'paper_archive', 'custom_archive']);
  const ARCHIVE_FOR = { real: 'real_archive', paper: 'paper_archive', custom: 'custom_archive' };
  const RESTORE_FOR = { real_archive: 'real', paper_archive: 'paper', custom_archive: 'custom' };

  let cache = null;
  let backendAvailable = null;

  function uid(prefix = 'trd') {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function readLocal() {
    try {
      const raw = JSON.parse(root.localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter(t => t && typeof t === 'object' && Array.isArray(t.legs)) : [];
    } catch {
      return [];
    }
  }

  function writeLocal(trades) {
    cache = trades;
    try {
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify(trades));
    } catch {}
    root.dispatchEvent(new CustomEvent('iwsm:opstra-portfolio-changed', { detail: { count: trades.length } }));
  }

  function normalizeLeg(raw) {
    const typ = String(raw.type || 'CE').toUpperCase();
    const entry = Number(raw.entry) || 0;
    const current = Number.isFinite(Number(raw.current)) ? Number(raw.current) : entry;
    const exitPx = Number(raw.exit) || 0;
    return {
      id: raw.id || uid('leg'),
      expiry: String(raw.expiry || ''),
      type: typ === 'PE' || typ === 'FUT' ? typ : 'CE',
      strike: typ === 'FUT' ? 0 : (Number(raw.strike) || 0),
      side: Number(raw.side) < 0 ? -1 : 1,
      lots: Math.max(1, Math.round(Number(raw.lots) || 1)),
      lotSize: Math.max(1, Math.round(Number(raw.lotSize) || 1)),
      entry,
      current,
      exit: exitPx,
      iv: Number.isFinite(Number(raw.iv)) && Number(raw.iv) > 0 ? Number(raw.iv) : null,
      enabled: raw.enabled !== false,
      closed: Boolean(raw.closed),
    };
  }

  function normalizeTrade(raw) {
    const bucket = VALID_BUCKETS.has(raw.portfolio) ? raw.portfolio : 'paper';
    const legs = (Array.isArray(raw.legs) ? raw.legs : []).map(normalizeLeg);
    const allClosed = legs.length > 0 && legs.every(l => l.closed);
    return {
      id: raw.id || uid('trd'),
      name: String(raw.name || 'Untitled Strategy').trim().slice(0, 100) || 'Untitled Strategy',
      symbol: String(raw.symbol || 'NIFTY').trim().toUpperCase(),
      exchange: raw.exchange === 'bse_fo' ? 'bse_fo' : 'nse_fo',
      portfolio: bucket,
      customGroup: String(raw.customGroup || '').trim().slice(0, 64),
      lotSize: Math.max(1, Math.round(Number(raw.lotSize) || legs[0]?.lotSize || 1)),
      entrySpot: Number(raw.entrySpot) || 0,
      currentSpot: Number(raw.currentSpot) || Number(raw.entrySpot) || 0,
      spotChangePct: Number(raw.spotChangePct) || 0,
      entryFutures: Number(raw.entryFutures) || 0,
      payoffDate: String(raw.payoffDate || ''),
      notes: String(raw.notes || ''),
      status: allClosed || raw.status === 'closed' ? 'closed' : 'open',
      createdAt: raw.createdAt || root.IWSMOpstraFeed?.nowISTStamp() || new Date().toISOString().slice(0, 16),
      updatedAt: Number(raw.updatedAt) || Date.now(),
      legs,
    };
  }

  function resolvePortfolioApi() {
    const syncBase = root.IWSMLiveSync?.getApiBase?.() || '';
    if (syncBase) return { ok: true, base: syncBase, cross: syncBase !== (root.location?.origin || '') };
    const isLocal = /^(127\.0\.0\.1|localhost)$/i.test(root.location?.hostname || '');
    return { ok: isLocal, base: '', cross: false };
  }

  async function backendPost(path, payload) {
    if (backendAvailable === false) return null;
    const api = resolvePortfolioApi();
    if (!api.ok) { backendAvailable = false; return null; }
    try {
      const r = await fetch(api.base + '/api/aliceblue/portfolio/' + path, {
        method: 'POST',
        credentials: api.cross ? 'omit' : 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      if (!r.ok) return null;
      backendAvailable = true;
      return await r.json();
    } catch {
      return null;
    }
  }

  async function syncFromBackend() {
    const api = resolvePortfolioApi();
    if (!api.ok) { backendAvailable = false; return list(); }
    try {
      const r = await fetch(api.base + '/api/aliceblue/portfolio/trades', {
        credentials: api.cross ? 'omit' : 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout(3000),
      });
      if (!r.ok) { backendAvailable = false; return list(); }
      const j = await r.json();
      backendAvailable = true;
      if (Array.isArray(j.trades) && j.trades.length) {
        const map = new Map();
        for (const t of readLocal()) map.set(t.id, normalizeTrade(t));
        for (const t of j.trades) {
          const nt = normalizeTrade(t);
          const prev = map.get(nt.id);
          if (!prev || nt.updatedAt >= prev.updatedAt) map.set(nt.id, nt);
        }
        const merged = [...map.values()].sort((a, b) => b.updatedAt - a.updatedAt);
        writeLocal(merged);
        return merged;
      }
    } catch {
      backendAvailable = false;
    }
    return list();
  }

  root.addEventListener?.('iwsm:live-api-changed', () => { backendAvailable = null; });

  function list() {
    if (!cache) cache = readLocal().map(normalizeTrade);
    return cache.slice();
  }

  function get(id) {
    return list().find(t => t.id === id) || null;
  }

  function save(rawTrade) {
    const trade = normalizeTrade({ ...rawTrade, updatedAt: Date.now() });
    const all = list();
    const idx = all.findIndex(t => t.id === trade.id);
    if (idx >= 0) all[idx] = trade;
    else all.unshift(trade);
    writeLocal(all);
    backendPost('save', { trade });
    return trade;
  }

  function updateNotes(id, notes) {
    const t = get(id);
    if (!t) return null;
    return save({ ...t, notes: String(notes || '') });
  }

  function bulk(action, ids, target = '') {
    const idSet = new Set((ids || []).map(String));
    if (!idSet.size) return list();
    let all = list();
    const now = Date.now();
    let cloneIds = {};
    if (action === 'delete') {
      all = all.filter(t => !idSet.has(t.id));
    } else if (action === 'move' && VALID_BUCKETS.has(target)) {
      all = all.map(t => (idSet.has(t.id) ? { ...t, portfolio: target, updatedAt: now } : t));
    } else if (action === 'archive') {
      all = all.map(t => {
        if (!idSet.has(t.id)) return t;
        const dest = VALID_BUCKETS.has(target) ? target : (ARCHIVE_FOR[t.portfolio] || 'paper_archive');
        return { ...t, portfolio: dest, updatedAt: now };
      });
    } else if (action === 'unarchive') {
      all = all.map(t => {
        if (!idSet.has(t.id)) return t;
        const dest = RESTORE_FOR[t.portfolio] || 'paper';
        return { ...t, portfolio: dest, updatedAt: now };
      });
    } else if (action === 'close') {
      all = all.map(t => {
        if (!idSet.has(t.id)) return t;
        const nextLegs = t.legs.map(l => (l.closed ? l : { ...l, exit: l.current || l.entry, closed: true }));
        return { ...t, legs: nextLegs, status: 'closed', updatedAt: now };
      });
    } else if (action === 'duplicate') {
      const clones = [];
      let bump = 1;
      for (const t of all) {
        if (!idSet.has(t.id)) continue;
        const cid = uid('trd');
        cloneIds[t.id] = cid;
        clones.push(normalizeTrade({
          ...JSON.parse(JSON.stringify(t)),
          id: cid,
          createdAt: root.IWSMOpstraFeed?.nowISTStamp() || t.createdAt,
          updatedAt: now + bump++,
        }));
      }
      all = [...clones, ...all];
    }
    writeLocal(all);
    backendPost('bulk', { action, ids: [...idSet], target, ...(Object.keys(cloneIds).length ? { cloneIds } : {}) });
    return all;
  }

  function exportJson() {
    return JSON.stringify({ format: 'iwsm-opstra-portfolio-v1', exportedAt: new Date().toISOString(), trades: list() }, null, 2);
  }

  function importJson(text) {
    const parsed = JSON.parse(text);
    const incoming = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.trades) ? parsed.trades : [];
    if (!incoming.length) throw Error('No valid trades found in file.');
    const map = new Map(list().map(t => [t.id, t]));
    const importedTrades = [];
    for (const raw of incoming) {
      const nt = normalizeTrade(raw);
      if (nt.legs.length) {
        map.set(nt.id, nt);
        importedTrades.push(nt);
      }
    }
    if (!importedTrades.length) throw Error('No trades with valid legs found in file.');
    const merged = [...map.values()].sort((a, b) => b.updatedAt - a.updatedAt);
    writeLocal(merged);
    for (const nt of importedTrades) backendPost('save', { trade: nt });
    return merged.length;
  }

  root.addEventListener('storage', e => {
    if (e.key === STORAGE_KEY || e.key === null) {
      cache = readLocal().map(normalizeTrade);
      root.dispatchEvent(new CustomEvent('iwsm:opstra-portfolio-changed', { detail: { count: cache.length } }));
    }
  });

  root.IWSMOpstraPortfolioStore = {
    STORAGE_KEY,
    VALID_BUCKETS,
    ARCHIVE_FOR,
    RESTORE_FOR,
    list,
    get,
    save,
    updateNotes,
    bulk,
    syncFromBackend,
    exportJson,
    importJson,
    normalizeTrade,
  };
})(window);
