(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IWSMPaperChart = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const W = 900, H = 370, LEFT = 72, RIGHT = 20, TOP = 26, BOTTOM = 48;
  const finite = Number.isFinite;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = value => finite(value) ? value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : 'Unavailable';
  const compact = value => !finite(value) ? '—' : Math.abs(value) >= 100000 ? (value / 100000).toFixed(1) + 'L' : Math.abs(value) >= 1000 ? (value / 1000).toFixed(0) + 'k' : value.toFixed(0);

  /** Pure geometry: a gap remains a gap; no missing premium is plotted as zero. */
  function geometry(analysis) {
    const curve = Array.isArray(analysis?.curve) ? analysis.curve.map(row => ({ spot: row.spot, current: finite(row.current) ? row.current : null, expiry: finite(row.expiry) ? row.expiry : null })) : [];
    if (!curve.length) return null;
    if (curve.some((row, i) => !finite(row.spot) || row.spot < 0 || (i > 0 && row.spot <= curve[i - 1].spot))) throw Error('Payoff prices must be finite and strictly increasing.');
    const prices = curve.map(row => row.spot), values = curve.flatMap(row => [row.current, row.expiry]).filter(finite);
    let xMin = prices[0], xMax = prices.at(-1);
    if (xMin === xMax) { xMin = Math.max(0, xMin - 1); xMax += 1; }
    let yMin = Math.min(0, ...values), yMax = Math.max(0, ...values);
    const padding = yMax === yMin ? 1 : (yMax - yMin) * 0.1;
    yMin -= padding; yMax += padding;
    const width = W - LEFT - RIGHT, height = H - TOP - BOTTOM;
    const x = value => LEFT + (value - xMin) / (xMax - xMin) * width;
    const y = value => TOP + (yMax - value) / (yMax - yMin) * height;
    const nearest = value => {
      if (!finite(value)) return 0;
      let low = 0, high = curve.length - 1;
      while (low < high) { const mid = Math.floor((low + high) / 2); if (curve[mid].spot < value) low = mid + 1; else high = mid; }
      return low > 0 && Math.abs(curve[low - 1].spot - value) <= Math.abs(curve[low].spot - value) ? low - 1 : low;
    };
    function path(key) {
      let drawing = false;
      return curve.map(row => {
        if (row[key] === null) { drawing = false; return ''; }
        const part = (drawing ? 'L' : 'M') + x(row.spot).toFixed(1) + ',' + y(row[key]).toFixed(1);
        drawing = true;
        return part;
      }).join(' ');
    }
    // Split at each exact zero crossing, preventing a green polygon from covering a loss.
    function fills(key) {
      const out = { gain: [], loss: [] }, baseline = y(0);
      function segment(a, b) {
        if (a.value === 0 && b.value === 0) return;
        const sign = a.value !== 0 ? a.value : b.value;
        out[sign >= 0 ? 'gain' : 'loss'].push(
          'M' + x(a.spot).toFixed(1) + ',' + baseline.toFixed(1) +
          'L' + x(a.spot).toFixed(1) + ',' + y(a.value).toFixed(1) +
          'L' + x(b.spot).toFixed(1) + ',' + y(b.value).toFixed(1) +
          'L' + x(b.spot).toFixed(1) + ',' + baseline.toFixed(1) + 'Z'
        );
      }
      for (let i = 1; i < curve.length; i++) {
        const a = curve[i - 1], b = curve[i];
        if (a[key] === null || b[key] === null) continue;
        const p = { spot: a.spot, value: a[key] }, q = { spot: b.spot, value: b[key] };
        if (p.value * q.value < 0) {
          const zero = { spot: p.spot + (q.spot - p.spot) * -p.value / (q.value - p.value), value: 0 };
          segment(p, zero); segment(zero, q);
        } else segment(p, q);
      }
      return { gain: out.gain.join(''), loss: out.loss.join('') };
    }
    function strokeSegments(key) {
      const out = { gain: [], loss: [] };
      function addSeg(a, b) {
        const sign = a.value !== 0 ? a.value : b.value;
        out[sign >= 0 ? 'gain' : 'loss'].push(
          'M' + x(a.spot).toFixed(1) + ',' + y(a.value).toFixed(1) +
          'L' + x(b.spot).toFixed(1) + ',' + y(b.value).toFixed(1)
        );
      }
      for (let i = 1; i < curve.length; i++) {
        const a = curve[i - 1], b = curve[i];
        if (a[key] === null || b[key] === null) continue;
        const p = { spot: a.spot, value: a[key] }, q = { spot: b.spot, value: b[key] };
        if (p.value * q.value < 0) {
          const zero = { spot: p.spot + (q.spot - p.spot) * -p.value / (q.value - p.value), value: 0 };
          addSeg(p, zero); addSeg(zero, q);
        } else addSeg(p, q);
      }
      return { gain: out.gain.join(' '), loss: out.loss.join(' ') };
    }
    const indexAtX = pixel => nearest(xMin + (clamp(pixel, LEFT, W - RIGHT) - LEFT) / width * (xMax - xMin));
    return { W, H, LEFT, RIGHT, TOP, BOTTOM, width, height, curve, xMin, xMax, yMin, yMax, x, y, nearest, indexAtX, path, fills, strokeSegments };
  }

  const style = `
    .pp-chart{position:relative;color:var(--ink);font:11.5px/1.4 Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
    .pp-chart svg{display:block;width:100%;height:auto;max-height:none;aspect-ratio:900/370;touch-action:pan-y;background:transparent}
    .pp-chart .pp-grid{stroke:var(--border);stroke-width:1;opacity:.45}
    .pp-chart .pp-zero{stroke:var(--muted);stroke-width:1;opacity:.65}
    .pp-chart .pp-axis{fill:var(--muted);font:11px Inter,sans-serif}
    .pp-chart .pp-sigma-band-outer{fill:var(--muted);fill-opacity:.045}
    .pp-chart .pp-sigma-band{fill:var(--gain);fill-opacity:.065}
    .pp-chart .pp-sigma-text{fill:var(--muted);font:600 10.5px Inter,sans-serif}
    .pp-chart .pp-expiry-gain{fill:none;stroke:var(--gain);stroke-width:2}
    .pp-chart .pp-expiry-loss{fill:none;stroke:var(--loss);stroke-width:2}
    .pp-chart .pp-current{fill:none;stroke:var(--accent);stroke-width:1.6;stroke-dasharray:5 4;opacity:.9}
    .pp-chart .pp-gain{fill:var(--gain);fill-opacity:.18}
    .pp-chart .pp-loss{fill:var(--loss);fill-opacity:.17}
    .pp-chart .pp-spot{stroke:var(--gain);stroke-width:1.5;stroke-dasharray:3 3}
    .pp-chart .pp-spot-label{fill:var(--muted);font:600 10.5px Inter,sans-serif}
    .pp-chart .pp-crosshair{stroke:var(--ink);stroke-width:1;stroke-dasharray:3 3;opacity:.6}
    .pp-chart .pp-point-expiry{fill:var(--gain);stroke:var(--surface);stroke-width:2}
    .pp-chart .pp-point-current{fill:var(--accent);stroke:var(--surface);stroke-width:2}
    .pp-chart .pp-tooltip{position:absolute;pointer-events:none;z-index:4;background:var(--surface);color:var(--ink);border:1px solid var(--border);border-radius:6px;box-shadow:0 6px 20px rgba(0,0,0,.16);padding:8px 11px;min-width:185px;max-width:250px;font:11.5px/1.45 Inter,sans-serif}
    .pp-chart .pp-tooltip>div{display:flex;justify-content:space-between;gap:14px}
    .pp-chart .pp-tooltip small{display:block;color:var(--muted);margin-top:3px;font-size:10.5px}
    .pp-chart .pp-inspector{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    .pp-chart .pp-inspector:focus-within{position:static;width:auto;height:auto;clip-path:none;display:block;margin-top:6px}
    .pp-chart .pp-inspector input{display:block;width:100%!important;accent-color:var(--accent)}
    .pp-chart .pp-readout{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    .pp-chart [hidden]{display:none!important}
  `;

  function render(host, analysis, options = {}) {
    if (!host || typeof host.querySelector !== 'function') throw Error('Provide a chart host element.');
    if (analysis?.empty || !analysis?.curve?.length) {
      host.innerHTML = '<p class="opstra-empty">' + esc(analysis?.reason || 'Add an open position to inspect its payoff.') + '</p>';
      return { destroy() { host.replaceChildren(); } };
    }
    const g = geometry(analysis), fills = g.fills('expiry'), strokes = g.strokeSegments('expiry');
    const targetName = analysis.isExpiryPayoff === false ? 'Pay-off' : 'Expiry', targetDate = analysis.payoffDate || analysis.expiry;
    const spot = finite(analysis.spot) ? analysis.spot : null, spotX = spot === null ? null : g.x(spot);
    const futureBasis = analysis.basis === 'future', scenarioName = futureBasis ? 'Futures Price' : 'Underlying Price', fromLabel = futureBasis ? 'From futures' : 'From spot';
    const ticks = Array.from({ length: 6 }, (_, i) => g.yMin + (g.yMax - g.yMin) * i / 5);
    const xticks = Array.from({ length: 7 }, (_, i) => g.xMin + (g.xMax - g.xMin) * i / 6);

    // +/-2 sigma outer shaded zone & +/-1 sigma inner shaded cone (exact Opstra style)
    let sigmaSvg = '';
    const sd = analysis.stdDev;
    if (sd && finite(sd.minus1) && finite(sd.plus1)) {
      if (finite(sd.minus2) && finite(sd.plus2)) {
        const s2L = clamp(g.x(sd.minus2), LEFT, W - RIGHT), s2R = clamp(g.x(sd.plus2), LEFT, W - RIGHT);
        if (s2R > s2L) {
          sigmaSvg += '<rect class="pp-sigma-band-outer" x="' + s2L.toFixed(1) + '" y="' + TOP + '" width="' + (s2R - s2L).toFixed(1) + '" height="' + g.height + '"/>';
        }
      }
      const s1L = clamp(g.x(sd.minus1), LEFT, W - RIGHT), s1R = clamp(g.x(sd.plus1), LEFT, W - RIGHT);
      if (s1R > s1L) {
        sigmaSvg += '<rect class="pp-sigma-band" x="' + s1L.toFixed(1) + '" y="' + TOP + '" width="' + (s1R - s1L).toFixed(1) + '" height="' + g.height + '"/>';
      }
      for (const [tag, price] of [['-2σ', sd.minus2], ['-1σ', sd.minus1], ['+1σ', sd.plus1], ['+2σ', sd.plus2]]) {
        if (!finite(price)) continue;
        const sx = g.x(price);
        if (sx >= LEFT + 14 && sx <= W - RIGHT - 14) {
          sigmaSvg += '<text class="pp-sigma-text" x="' + sx.toFixed(1) + '" y="' + (TOP - 8) + '" text-anchor="middle">' + tag + '</text>';
        }
      }
    }

    host.innerHTML =
      '<style>' + style + '</style><div class="pp-chart">' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc((options.symbol || '') + ' payoff chart') + '">' +
      sigmaSvg +
      ticks.map(v => '<path class="pp-grid" d="M' + LEFT + ',' + g.y(v).toFixed(1) + 'H' + (W - RIGHT) + '"/><text class="pp-axis" x="' + (LEFT - 10) + '" y="' + (g.y(v) + 4).toFixed(1) + '" text-anchor="end">' + compact(v) + '</text>').join('') +
      xticks.map(v => '<text class="pp-axis" x="' + g.x(v).toFixed(1) + '" y="' + (H - BOTTOM + 18) + '" text-anchor="middle">' + (spot < 100 ? v.toFixed(2) : Math.round(v).toLocaleString('en-IN')) + '</text>').join('') +
      '<path class="pp-gain" d="' + fills.gain + '"/><path class="pp-loss" d="' + fills.loss + '"/><path class="pp-zero" d="M' + LEFT + ',' + g.y(0).toFixed(1) + 'H' + (W - RIGHT) + '"/>' +
      (spotX !== null && spotX >= LEFT && spotX <= W - RIGHT
        ? '<path class="pp-spot" d="M' + spotX.toFixed(1) + ',' + TOP + 'V' + (H - BOTTOM) + '"/><text class="pp-spot-label" x="' + spotX.toFixed(1) + '" y="' + (TOP - 8) + '" text-anchor="middle">' + (Number.isInteger(spot) ? spot : spot.toFixed(spot < 100 ? 2 : 1)) + '</text>'
        : '') +
      '<path class="pp-current" d="' + g.path('current') + '"/>' +
      (strokes.gain ? '<path class="pp-expiry-gain" d="' + strokes.gain + '"/>' : '') +
      (strokes.loss ? '<path class="pp-expiry-loss" d="' + strokes.loss + '"/>' : '') +
      '<g class="pp-focus" hidden><path class="pp-crosshair"/><circle class="pp-point-current" r="3.8"/><circle class="pp-point-expiry" r="3.8"/></g>' +
      '<text class="pp-axis" transform="rotate(-90 16 ' + (TOP + g.height / 2) + ')" x="16" y="' + (TOP + g.height / 2) + '" text-anchor="middle">Profit/Loss</text>' +
      '<text class="pp-axis" x="' + (LEFT + g.width / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + scenarioName + '</text>' +
      '</svg>' +
      '<div class="pp-tooltip" hidden></div>' +
      '<output class="pp-readout" aria-live="polite"></output>' +
      '<label class="pp-inspector">Inspect price<input type="range" min="0" max="' + (g.curve.length - 1) + '" step="1" aria-label="Payoff price inspector"></label>' +
      '</div>';

    const wrapper = host.querySelector('.pp-chart'), svg = host.querySelector('svg'), focus = host.querySelector('.pp-focus'), line = host.querySelector('.pp-crosshair'), current = host.querySelector('.pp-point-current'), expiry = host.querySelector('.pp-point-expiry'), tooltip = host.querySelector('.pp-tooltip'), output = host.querySelector('.pp-readout'), range = host.querySelector('input[type="range"]');
    let index = g.nearest(spot ?? g.curve[0].spot);

    function inspect(next, showTooltip) {
      index = clamp(Math.round(Number(next) || 0), 0, g.curve.length - 1);
      const row = g.curve[index], px = g.x(row.spot);
      focus.hidden = !showTooltip;
      if (showTooltip) focus.removeAttribute('hidden');
      line.setAttribute('d', 'M' + px.toFixed(1) + ',' + TOP + 'V' + (H - BOTTOM));
      for (const [node, key] of [[current, 'current'], [expiry, 'expiry']]) {
        if (row[key] === null) node.setAttribute('visibility', 'hidden');
        else { node.removeAttribute('visibility'); node.setAttribute('cx', px.toFixed(1)); node.setAttribute('cy', g.y(row[key]).toFixed(1)); }
      }
      range.value = String(index);
      const change = spot > 0 ? (row.spot / spot - 1) * 100 : null;
      const targetCurveLabel = analysis.targetCurveLabel || 'On Target (T+0)';
      output.textContent = scenarioName + ' ₹' + money(row.spot) + ' · ' + targetCurveLabel + ' ₹' + money(row.current) + ' · On ' + targetName + ' ₹' + money(row.expiry);
      tooltip.innerHTML =
        '<div><strong>' + (futureBasis ? 'Futures' : 'Spot') + '</strong><strong>₹' + money(row.spot) + '</strong></div>' +
        '<div><span>' + fromLabel + '</span><span>' + (change === null ? '—' : (change >= 0 ? '+' : '') + change.toFixed(2) + '%') + '</span></div>' +
        '<div><span>' + esc(targetCurveLabel) + '</span><strong>₹' + money(row.current) + '</strong></div>' +
        '<div><span>On ' + targetName + ' (' + esc(targetDate) + ')</span><strong>₹' + money(row.expiry) + '</strong></div>';
      tooltip.hidden = !showTooltip;
      if (showTooltip) {
        const r = svg.getBoundingClientRect(), wrap = wrapper.getBoundingClientRect(), scale = Math.min(r.width / W, r.height / H), offset = (r.width - W * scale) / 2;
        const tipWidth = tooltip.offsetWidth || 200, tipHeight = tooltip.offsetHeight || 110;
        let leftPos = r.left - wrap.left + offset + px * scale + 12;
        if (leftPos + tipWidth > wrap.width) leftPos = r.left - wrap.left + offset + px * scale - tipWidth - 12;
        tooltip.style.left = clamp(leftPos, 0, Math.max(0, wrap.width - tipWidth)) + 'px';
        const anchorY = row.current !== null ? g.y(row.current) : row.expiry !== null ? g.y(row.expiry) : g.y(0);
        tooltip.style.top = clamp(r.top - wrap.top + (r.height - H * scale) / 2 + anchorY * scale - tipHeight - 10, 4, Math.max(4, wrap.height - tipHeight - 4)) + 'px';
      }
      if (typeof options.onInspect === 'function') options.onInspect({ ...row, index, basis: futureBasis ? 'future' : 'spot' });
      return row;
    }

    function pointer(event) {
      const r = svg.getBoundingClientRect(), scale = Math.min(r.width / W, r.height / H);
      if (!(scale > 0)) return;
      const px = (event.clientX - r.left - (r.width - W * scale) / 2) / scale;
      inspect(g.indexAtX(px), true);
    }
    svg.addEventListener('pointermove', pointer);
    svg.addEventListener('pointerdown', pointer);
    const leave = () => { tooltip.hidden = true; focus.hidden = true; };
    svg.addEventListener('pointerleave', leave);
    const input = () => inspect(range.value, true);
    range.addEventListener('input', input);
    const blur = () => { tooltip.hidden = true; focus.hidden = true; };
    range.addEventListener('blur', blur);
    inspect(index, false);

    return {
      inspect: next => inspect(next, true),
      destroy() {
        svg.removeEventListener('pointermove', pointer);
        svg.removeEventListener('pointerdown', pointer);
        svg.removeEventListener('pointerleave', leave);
        range.removeEventListener('input', input);
        range.removeEventListener('blur', blur);
        host.replaceChildren();
      },
    };
  }
  return { geometry, render };
});
