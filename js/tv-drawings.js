/* IWSM Interactive TradingView-Style Drawing Overlay for Lightweight Charts
 * Inspired by TradingView & deepentropy/lightweight-charts-drawing.
 * Anchors all drawings to real (time, price) coordinates so they pan & zoom cleanly.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'iwsm_tv_drawings_v1';
  const FIB_LEVELS = [
    { r: 0, label: '0%', color: '#64748b' },
    { r: 0.236, label: '23.6%', color: '#ef4444' },
    { r: 0.382, label: '38.2%', color: '#f59e0b' },
    { r: 0.5, label: '50%', color: '#10b981' },
    { r: 0.618, label: '61.8%', color: '#0ea5e9' },
    { r: 0.786, label: '78.6%', color: '#8b5cf6' },
    { r: 1, label: '100%', color: '#64748b' },
  ];

  const TOOLS = [
    { id: 'cursor', label: 'Crosshair / Select', short: '↖', points: 0 },
    { id: 'trendline', label: 'Trend Line', short: '╱', points: 2 },
    { id: 'ray', label: 'Trend Ray', short: '↗', points: 2 },
    { id: 'hline', label: 'Horizontal Line (S/R)', short: '─', points: 1 },
    { id: 'vline', label: 'Vertical Line', short: '│', points: 1 },
    { id: 'channel', label: 'Parallel Channel', short: '⫽', points: 2 },
    { id: 'fib', label: 'Fib Retracement', short: 'Fib', points: 2 },
    { id: 'rect', label: 'Supply / Demand Zone', short: '▭', points: 2 },
    { id: 'long_rr', label: 'Long Position (R:R)', short: 'L↑', points: 2 },
    { id: 'short_rr', label: 'Short Position (R:R)', short: 'S↓', points: 2 },
    { id: 'measure', label: 'Price & Bars Measure', short: '📏', points: 2 },
    { id: 'text', label: 'Text Note', short: 'T', points: 1 },
  ];

  function loadAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveAll(map) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(map)); } catch {}
  }

  function fmtPrice(v) {
    if (!Number.isFinite(v)) return '—';
    const abs = Math.abs(v);
    if (abs >= 1000) return v.toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
    if (abs >= 1) return v.toFixed(2);
    return v.toFixed(5);
  }

  class DrawingLayer {
    constructor(hostEl, getContext) {
      this.host = hostEl;
      this.getContext = getContext; // returns { chart, series, bars, symbol }
      this.tool = 'cursor';
      this.magnet = false;
      this.symbol = 'NIFTY';
      this.items = [];
      this.draft = null;
      this.hoverPt = null;
      this.onStateChange = null;

      this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      this.svg.setAttribute('class', 'tvc-draw-svg');
      this.svg.setAttribute('aria-hidden', 'true');
      this.host.appendChild(this.svg);

      this._onPointerDown = this._onPointerDown.bind(this);
      this._onPointerMove = this._onPointerMove.bind(this);
      this._onKeyDown = this._onKeyDown.bind(this);

      this.svg.addEventListener('pointerdown', this._onPointerDown);
      this.svg.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('keydown', this._onKeyDown);
    }

    setSymbol(symbol) {
      this.symbol = String(symbol || 'NIFTY').toUpperCase();
      const all = loadAll();
      this.items = Array.isArray(all[this.symbol]) ? all[this.symbol] : [];
      this.draft = null;
      this.render();
      this._notify();
    }

    setTool(toolId) {
      this.tool = TOOLS.some(t => t.id === toolId) ? toolId : 'cursor';
      this.draft = null;
      this.hoverPt = null;
      this.svg.classList.toggle('is-drawing', this.tool !== 'cursor');
      this.render();
      this._notify();
    }

    setMagnet(enabled) {
      this.magnet = !!enabled;
      this._notify();
    }

    undo() {
      if (this.draft) {
        this.draft = null;
      } else if (this.items.length) {
        this.items.pop();
        this._persist();
      }
      this.render();
      this._notify();
    }

    clear() {
      this.draft = null;
      this.items = [];
      this._persist();
      this.render();
      this._notify();
    }

    _persist() {
      const all = loadAll();
      all[this.symbol] = this.items.slice(-80);
      saveAll(all);
    }

    _notify() {
      if (typeof this.onStateChange === 'function') {
        this.onStateChange({ tool: this.tool, magnet: this.magnet, count: this.items.length });
      }
    }

    _clientToData(evt) {
      const ctx = this.getContext();
      if (!ctx || !ctx.chart || !ctx.series) return null;
      const rect = this.svg.getBoundingClientRect();
      const x = evt.clientX - rect.left;
      const y = evt.clientY - rect.top;
      const ts = ctx.chart.timeScale();
      let time = ts.coordinateToTime(x);
      let price = ctx.series.coordinateToPrice(y);
      if (price === null || !Number.isFinite(price)) return null;

      // Fallback time interpolation when clicking slightly past the final bar
      const bars = ctx.bars || [];
      if ((time === null || time === undefined) && bars.length >= 2) {
        const idx = ts.coordinateToLogical(x);
        if (idx !== null && Number.isFinite(idx)) {
          const step = bars[bars.length - 1].time - bars[bars.length - 2].time;
          const clamped = Math.max(0, Math.min(bars.length - 1, Math.round(idx)));
          const delta = Math.round(idx) - clamped;
          time = bars[clamped].time + delta * step;
        }
      }
      if (time === null || time === undefined) return null;

      if (this.magnet && bars.length) {
        // Snap price to closest OHLC level of nearest bar
        let nearest = bars[0];
        let bestD = Infinity;
        for (let i = 0; i < bars.length; i++) {
          const d = Math.abs(bars[i].time - time);
          if (d < bestD) { bestD = d; nearest = bars[i]; }
        }
        const cands = [nearest.open, nearest.high, nearest.low, nearest.close];
        let bestP = price;
        let bestPD = Infinity;
        for (const p of cands) {
          const d = Math.abs(p - price);
          if (d < bestPD) { bestPD = d; bestP = p; }
        }
        time = nearest.time;
        price = bestP;
      }
      return { time, price };
    }

    _dataToXY(pt) {
      const ctx = this.getContext();
      if (!ctx || !ctx.chart || !ctx.series || !pt) return null;
      const ts = ctx.chart.timeScale();
      let x = ts.timeToCoordinate(pt.time);
      if (x === null && ctx.bars && ctx.bars.length >= 2) {
        // Interpolate x for extrapolated or off-bar timestamps
        const bars = ctx.bars;
        const step = bars[bars.length - 1].time - bars[bars.length - 2].time || 300;
        let refIdx = bars.length - 1;
        for (let i = 0; i < bars.length; i++) {
          if (bars[i].time >= pt.time) { refIdx = i; break; }
        }
        const estLogical = refIdx + (pt.time - bars[refIdx].time) / step;
        x = ts.logicalToCoordinate(estLogical);
      }
      const y = ctx.series.priceToCoordinate(pt.price);
      if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y)) return null;
      return { x, y };
    }

    _onKeyDown(evt) {
      if (evt.key === 'Escape' && (this.draft || this.tool !== 'cursor')) {
        this.draft = null;
        this.setTool('cursor');
      }
    }

    _onPointerDown(evt) {
      if (this.tool === 'cursor' || evt.button !== 0) return;
      evt.preventDefault();
      evt.stopPropagation();
      const pt = this._clientToData(evt);
      if (!pt) return;

      const spec = TOOLS.find(t => t.id === this.tool);
      if (!spec) return;

      if (spec.points === 1) {
        let text = '';
        if (this.tool === 'text') {
          text = window.prompt('Annotation label:', 'Key Level') || '';
          if (!text.trim()) return;
        }
        this.items.push({ id: Date.now() + Math.random(), type: this.tool, p1: pt, text: text.trim() });
        this._persist();
        this.setTool('cursor');
        return;
      }

      if (!this.draft) {
        this.draft = { id: Date.now() + Math.random(), type: this.tool, p1: pt, p2: pt };
        this.render();
      } else {
        this.draft.p2 = pt;
        this.items.push(this.draft);
        this.draft = null;
        this._persist();
        this.setTool('cursor');
      }
    }

    _onPointerMove(evt) {
      if (!this.draft) return;
      const pt = this._clientToData(evt);
      if (!pt) return;
      this.draft.p2 = pt;
      this.render();
    }

    render() {
      const w = this.host.clientWidth || 0;
      const h = this.host.clientHeight || 0;
      this.svg.setAttribute('viewBox', `0 0 ${Math.max(1, w)} ${Math.max(1, h)}`);
      while (this.svg.firstChild) this.svg.removeChild(this.svg.firstChild);

      const list = this.draft ? [...this.items, this.draft] : this.items;
      if (!list.length) return;

      const ns = 'http://www.w3.org/2000/svg';
      const el = (tag, attrs, txt) => {
        const node = document.createElementNS(ns, tag);
        for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, String(v));
        if (txt !== undefined) node.textContent = txt;
        this.svg.appendChild(node);
        return node;
      };

      for (const item of list) {
        const a = this._dataToXY(item.p1);
        if (!a) continue;

        if (item.type === 'hline') {
          el('line', { x1: 0, y1: a.y, x2: w, y2: a.y, stroke: '#2962ff', 'stroke-width': 1.5, 'stroke-dasharray': '5 3' });
          el('rect', { x: 8, y: a.y - 18, width: 88, height: 17, rx: 3, fill: '#2962ff' });
          el('text', { x: 14, y: a.y - 6, fill: '#ffffff', 'font-size': 10.5, 'font-weight': 600 }, fmtPrice(item.p1.price));
          continue;
        }
        if (item.type === 'vline') {
          el('line', { x1: a.x, y1: 0, x2: a.x, y2: h, stroke: '#8b5cf6', 'stroke-width': 1.4, 'stroke-dasharray': '4 3' });
          continue;
        }
        if (item.type === 'text') {
          const txt = item.text || 'Note';
          const bw = Math.max(64, txt.length * 7.2 + 16);
          el('rect', { x: a.x - 4, y: a.y - 18, width: bw, height: 22, rx: 4, fill: 'rgba(15, 23, 42, 0.88)', stroke: '#3b82f6', 'stroke-width': 1 });
          el('text', { x: a.x + 4, y: a.y - 3, fill: '#f8fafc', 'font-size': 11, 'font-weight': 600 }, txt);
          continue;
        }

        const b = this._dataToXY(item.p2);
        if (!b) continue;

        if (item.type === 'trendline') {
          el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#2962ff', 'stroke-width': 2 });
          el('circle', { cx: a.x, cy: a.y, r: 3.5, fill: '#2962ff', stroke: '#fff', 'stroke-width': 1 });
          el('circle', { cx: b.x, cy: b.y, r: 3.5, fill: '#2962ff', stroke: '#fff', 'stroke-width': 1 });
        } else if (item.type === 'ray') {
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const mult = dist > 1 ? Math.max(w, h) / dist : 0;
          el('line', { x1: a.x, y1: a.y, x2: a.x + dx * mult * 2, y2: a.y + dy * mult * 2, stroke: '#0ea5e9', 'stroke-width': 2 });
          el('circle', { cx: a.x, cy: a.y, r: 3.5, fill: '#0ea5e9', stroke: '#fff', 'stroke-width': 1 });
          el('circle', { cx: b.x, cy: b.y, r: 3.5, fill: '#0ea5e9', stroke: '#fff', 'stroke-width': 1 });
        } else if (item.type === 'channel') {
          const offset = 36;
          const polyPts = `${a.x},${a.y} ${b.x},${b.y} ${b.x},${b.y - offset} ${a.x},${a.y - offset}`;
          el('polygon', { points: polyPts, fill: 'rgba(41, 98, 255, 0.12)' });
          el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#2962ff', 'stroke-width': 1.8 });
          el('line', { x1: a.x, y1: a.y - offset, x2: b.x, y2: b.y - offset, stroke: '#2962ff', 'stroke-width': 1.8 });
          el('line', { x1: a.x, y1: a.y - offset / 2, x2: b.x, y2: b.y - offset / 2, stroke: '#2962ff', 'stroke-width': 1, 'stroke-dasharray': '4 4' });
        } else if (item.type === 'rect') {
          const rx = Math.min(a.x, b.x), ry = Math.min(a.y, b.y);
          const rw = Math.max(4, Math.abs(b.x - a.x)), rh = Math.max(4, Math.abs(b.y - a.y));
          el('rect', { x: rx, y: ry, width: rw, height: rh, fill: 'rgba(16, 185, 129, 0.14)', stroke: '#10b981', 'stroke-width': 1.5 });
        } else if (item.type === 'fib') {
          const x1 = Math.min(a.x, b.x);
          const x2 = Math.max(a.x, b.x, x1 + 90);
          const pDiff = item.p2.price - item.p1.price;
          el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#94a3b8', 'stroke-width': 1, 'stroke-dasharray': '3 3' });
          for (const lvl of FIB_LEVELS) {
            const ly = a.y + (b.y - a.y) * lvl.r;
            const lp = item.p1.price + pDiff * lvl.r;
            el('line', { x1, y1: ly, x2, y2: ly, stroke: lvl.color, 'stroke-width': 1.25 });
            el('text', { x: x1 + 4, y: ly - 3, fill: lvl.color, 'font-size': 10, 'font-weight': 700 }, `${lvl.label} (${fmtPrice(lp)})`);
          }
        } else if (item.type === 'long_rr' || item.type === 'short_rr') {
          const isLong = item.type === 'long_rr';
          const rx = Math.min(a.x, b.x);
          const rw = Math.max(85, Math.abs(b.x - a.x));
          const draggedTowardReward = isLong ? (b.y <= a.y) : (b.y >= a.y);
          const spanY = Math.max(16, Math.abs(b.y - a.y));
          const rewardH = draggedTowardReward ? spanY : spanY * 2;
          const riskH = draggedTowardReward ? Math.max(14, spanY * 0.5) : spanY;
          const entryY = a.y;
          const targetY = isLong ? entryY - rewardH : entryY + rewardH;
          const stopY = isLong ? entryY + riskH : entryY - riskH;
          const rawDiff = Math.abs(item.p2.price - item.p1.price);
          const rewardPriceDiff = draggedTowardReward ? rawDiff : rawDiff * 2;
          const riskPriceDiff = draggedTowardReward ? rawDiff * 0.5 : rawDiff;
          const stopPrice = isLong ? item.p1.price - riskPriceDiff : item.p1.price + riskPriceDiff;
          const targetPrice = isLong ? item.p1.price + rewardPriceDiff : item.p1.price - rewardPriceDiff;

          el('rect', { x: rx, y: Math.min(entryY, targetY), width: rw, height: Math.abs(targetY - entryY), fill: 'rgba(16, 185, 129, 0.22)', stroke: '#10b981', 'stroke-width': 1.2 });
          el('rect', { x: rx, y: Math.min(entryY, stopY), width: rw, height: Math.abs(stopY - entryY), fill: 'rgba(239, 68, 68, 0.22)', stroke: '#ef4444', 'stroke-width': 1.2 });
          el('line', { x1: rx, y1: entryY, x2: rx + rw, y2: entryY, stroke: '#94a3b8', 'stroke-width': 1.2 });
          el('text', { x: rx + 6, y: Math.min(entryY, targetY) + 13, fill: '#10b981', 'font-size': 10.5, 'font-weight': 700 }, `Target ${fmtPrice(targetPrice)} · R:R 2.0`);
          el('text', { x: rx + 6, y: Math.max(entryY, stopY) - 4, fill: '#ef4444', 'font-size': 10.5, 'font-weight': 700 }, `Stop ${fmtPrice(stopPrice)}`);
        } else if (item.type === 'measure') {
          const rx = Math.min(a.x, b.x), ry = Math.min(a.y, b.y);
          const rw = Math.max(4, Math.abs(b.x - a.x)), rh = Math.max(4, Math.abs(b.y - a.y));
          const dp = item.p2.price - item.p1.price;
          const pct = item.p1.price ? (dp / item.p1.price) * 100 : 0;
          const col = dp >= 0 ? '#10b981' : '#ef4444';
          el('rect', { x: rx, y: ry, width: rw, height: rh, fill: dp >= 0 ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)', stroke: col, 'stroke-width': 1.4 });
          const lbl = `${dp >= 0 ? '+' : ''}${fmtPrice(dp)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)`;
          el('rect', { x: rx + rw / 2 - 64, y: Math.max(4, ry - 22), width: 128, height: 19, rx: 4, fill: col });
          el('text', { x: rx + rw / 2, y: Math.max(17, ry - 9), fill: '#fff', 'font-size': 10.5, 'font-weight': 700, 'text-anchor': 'middle' }, lbl);
        }
      }
    }

    destroy() {
      window.removeEventListener('keydown', this._onKeyDown);
      this.svg.remove();
    }
  }

  global.IWSMDrawings = { TOOLS, DrawingLayer };
})(window);
