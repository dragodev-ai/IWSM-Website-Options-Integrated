/* IWSM Technical Indicators & Pine-Style Strategy Backtester Engine
 * Inspired by TradingView Pine Script, keptaduona/wickline, nardew/talipp, and pynecore-strategies.
 * Pure client-side mathematics on verified OHLCV bars — zero external dependencies.
 */
(function (global) {
  'use strict';

  function num(v) {
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  }

  function heikinAshi(bars) {
    if (!bars || !bars.length) return [];
    const out = [];
    let prevOpen = bars[0].open;
    let prevClose = bars[0].close;
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      const haClose = (b.open + b.high + b.low + b.close) / 4;
      const haOpen = i === 0 ? (b.open + b.close) / 2 : (prevOpen + prevClose) / 2;
      const haHigh = Math.max(b.high, haOpen, haClose);
      const haLow = Math.min(b.low, haOpen, haClose);
      out.push({
        time: b.time,
        open: +haOpen.toFixed(6),
        high: +haHigh.toFixed(6),
        low: +haLow.toFixed(6),
        close: +haClose.toFixed(6),
        volume: b.volume || 0,
      });
      prevOpen = haOpen;
      prevClose = haClose;
    }
    return out;
  }

  function smaValues(values, period) {
    const out = new Array(values.length).fill(null);
    if (period <= 0) return out;
    let sum = 0;
    let valid = 0;
    for (let i = 0; i < values.length; i++) {
      const v = num(values[i]);
      if (v !== null) { sum += v; valid++; }
      if (i >= period) {
        const old = num(values[i - period]);
        if (old !== null) { sum -= old; valid--; }
      }
      if (i >= period - 1 && valid === period) out[i] = sum / period;
    }
    return out;
  }

  function emaValues(values, period) {
    const out = new Array(values.length).fill(null);
    if (period <= 0 || values.length < period) return out;
    const k = 2 / (period + 1);
    let sum = 0;
    let start = -1;
    let count = 0;
    for (let i = 0; i < values.length; i++) {
      const v = num(values[i]);
      if (v === null) { sum = 0; count = 0; continue; }
      sum += v;
      count++;
      if (count === period) {
        out[i] = sum / period;
        start = i + 1;
        break;
      }
    }
    if (start < 0) return out;
    for (let i = start; i < values.length; i++) {
      const v = num(values[i]);
      out[i] = v === null ? out[i - 1] : v * k + out[i - 1] * (1 - k);
    }
    return out;
  }

  function wmaValues(values, period) {
    const out = new Array(values.length).fill(null);
    const denom = (period * (period + 1)) / 2;
    for (let i = period - 1; i < values.length; i++) {
      let sum = 0;
      let ok = true;
      for (let j = 0; j < period; j++) {
        const v = num(values[i - j]);
        if (v === null) { ok = false; break; }
        sum += v * (period - j);
      }
      if (ok) out[i] = sum / denom;
    }
    return out;
  }

  function rmaValues(values, period) {
    const out = new Array(values.length).fill(null);
    let sum = 0;
    let count = 0;
    let start = -1;
    for (let i = 0; i < values.length; i++) {
      const v = num(values[i]);
      if (v === null) continue;
      sum += v;
      count++;
      if (count === period) {
        out[i] = sum / period;
        start = i + 1;
        break;
      }
    }
    if (start < 0) return out;
    for (let i = start; i < values.length; i++) {
      const v = num(values[i]);
      out[i] = v === null ? out[i - 1] : (out[i - 1] * (period - 1) + v) / period;
    }
    return out;
  }

  function toSeries(bars, values) {
    const out = [];
    for (let i = 0; i < bars.length; i++) {
      const v = num(values[i]);
      if (v !== null) out.push({ time: bars[i].time, value: +v.toFixed(6) });
    }
    return out;
  }

  function calcTrueRange(bars) {
    const tr = new Array(bars.length).fill(0);
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      if (i === 0) tr[i] = b.high - b.low;
      else {
        const pc = bars[i - 1].close;
        tr[i] = Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc));
      }
    }
    return tr;
  }

  function calcATR(bars, period = 14) {
    return rmaValues(calcTrueRange(bars), period);
  }

  function calcVWAP(bars) {
    const out = new Array(bars.length).fill(null);
    let cumPV = 0;
    let cumV = 0;
    let lastDay = null;
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      const d = new Date(b.time * 1000).toISOString().slice(0, 10);
      if (d !== lastDay) { cumPV = 0; cumV = 0; lastDay = d; }
      const tp = (b.high + b.low + b.close) / 3;
      const vol = b.volume > 0 ? b.volume : 1;
      cumPV += tp * vol;
      cumV += vol;
      out[i] = cumV > 0 ? cumPV / cumV : tp;
    }
    return out;
  }

  function calcBollinger(bars, period = 20, mult = 2) {
    const closes = bars.map(b => b.close);
    const basis = smaValues(closes, period);
    const upper = new Array(bars.length).fill(null);
    const lower = new Array(bars.length).fill(null);
    for (let i = period - 1; i < bars.length; i++) {
      const m = basis[i];
      if (m === null) continue;
      let vsum = 0;
      for (let j = 0; j < period; j++) {
        const d = closes[i - j] - m;
        vsum += d * d;
      }
      const sd = Math.sqrt(vsum / period);
      upper[i] = m + mult * sd;
      lower[i] = m - mult * sd;
    }
    return { basis, upper, lower };
  }

  function calcSuperTrend(bars, period = 10, mult = 3) {
    const atr = calcATR(bars, period);
    const upperBand = new Array(bars.length).fill(null);
    const lowerBand = new Array(bars.length).fill(null);
    const st = new Array(bars.length).fill(null);
    const dir = new Array(bars.length).fill(1);
    for (let i = 0; i < bars.length; i++) {
      if (atr[i] === null) continue;
      const hl2 = (bars[i].high + bars[i].low) / 2;
      let ub = hl2 + mult * atr[i];
      let lb = hl2 - mult * atr[i];
      if (i > 0 && upperBand[i - 1] !== null) {
        ub = (ub < upperBand[i - 1] || bars[i - 1].close > upperBand[i - 1]) ? ub : upperBand[i - 1];
        lb = (lb > lowerBand[i - 1] || bars[i - 1].close < lowerBand[i - 1]) ? lb : lowerBand[i - 1];
      }
      upperBand[i] = ub;
      lowerBand[i] = lb;
      if (i === 0 || st[i - 1] === null) {
        dir[i] = bars[i].close >= lb ? 1 : -1;
      } else if (dir[i - 1] === 1) {
        dir[i] = bars[i].close < lb ? -1 : 1;
      } else {
        dir[i] = bars[i].close > ub ? 1 : -1;
      }
      st[i] = dir[i] === 1 ? lb : ub;
    }
    return { values: st, direction: dir };
  }

  function calcPSAR(bars, step = 0.02, maxStep = 0.2) {
    const out = new Array(bars.length).fill(null);
    if (bars.length < 3) return out;
    let bull = bars[1].close >= bars[0].close;
    let af = step;
    let ep = bull ? bars[0].high : bars[0].low;
    let sar = bull ? bars[0].low : bars[0].high;
    out[0] = sar;
    for (let i = 1; i < bars.length; i++) {
      sar = sar + af * (ep - sar);
      if (bull) {
        if (i >= 2) sar = Math.min(sar, bars[i - 1].low, bars[i - 2].low);
        if (bars[i].low < sar) {
          bull = false;
          sar = ep;
          ep = bars[i].low;
          af = step;
        } else if (bars[i].high > ep) {
          ep = bars[i].high;
          af = Math.min(maxStep, af + step);
        }
      } else {
        if (i >= 2) sar = Math.max(sar, bars[i - 1].high, bars[i - 2].high);
        if (bars[i].high > sar) {
          bull = true;
          sar = ep;
          ep = bars[i].high;
          af = step;
        } else if (bars[i].low < ep) {
          ep = bars[i].low;
          af = Math.min(maxStep, af + step);
        }
      }
      out[i] = sar;
    }
    return out;
  }

  function calcDonchian(bars, period = 20) {
    const upper = new Array(bars.length).fill(null);
    const lower = new Array(bars.length).fill(null);
    const mid = new Array(bars.length).fill(null);
    for (let i = period - 1; i < bars.length; i++) {
      let hi = -Infinity;
      let lo = Infinity;
      for (let j = 0; j < period; j++) {
        if (bars[i - j].high > hi) hi = bars[i - j].high;
        if (bars[i - j].low < lo) lo = bars[i - j].low;
      }
      upper[i] = hi;
      lower[i] = lo;
      mid[i] = (hi + lo) / 2;
    }
    return { upper, mid, lower };
  }

  function calcKeltner(bars, period = 20, mult = 2) {
    const mid = emaValues(bars.map(b => b.close), period);
    const atr = calcATR(bars, period);
    const upper = bars.map((_, i) => (mid[i] !== null && atr[i] !== null ? mid[i] + mult * atr[i] : null));
    const lower = bars.map((_, i) => (mid[i] !== null && atr[i] !== null ? mid[i] - mult * atr[i] : null));
    return { upper, mid, lower };
  }

  function calcIchimoku(bars, conv = 9, base = 26, spanB = 52) {
    const hlMid = (idx, len) => {
      if (idx < len - 1) return null;
      let hi = -Infinity, lo = Infinity;
      for (let j = 0; j < len; j++) {
        if (bars[idx - j].high > hi) hi = bars[idx - j].high;
        if (bars[idx - j].low < lo) lo = bars[idx - j].low;
      }
      return (hi + lo) / 2;
    };
    const tenkan = bars.map((_, i) => hlMid(i, conv));
    const kijun = bars.map((_, i) => hlMid(i, base));
    const senkouA = bars.map((_, i) => (tenkan[i] !== null && kijun[i] !== null ? (tenkan[i] + kijun[i]) / 2 : null));
    const senkouB = bars.map((_, i) => hlMid(i, spanB));
    return { tenkan, kijun, senkouA, senkouB };
  }

  function calcLinearRegression(bars, period = 50) {
    const out = new Array(bars.length).fill(null);
    for (let i = period - 1; i < bars.length; i++) {
      let sx = 0, sy = 0, sxy = 0, sxx = 0;
      for (let x = 0; x < period; x++) {
        const y = bars[i - period + 1 + x].close;
        sx += x; sy += y; sxy += x * y; sxx += x * x;
      }
      const denom = period * sxx - sx * sx;
      if (!denom) continue;
      const slope = (period * sxy - sx * sy) / denom;
      const intercept = (sy - slope * sx) / period;
      out[i] = intercept + slope * (period - 1);
    }
    return out;
  }

  function calcPivotsCPR(bars) {
    const pp = new Array(bars.length).fill(null);
    const r1 = new Array(bars.length).fill(null);
    const s1 = new Array(bars.length).fill(null);
    let curDay = null, dayH = -Infinity, dayL = Infinity, dayC = null;
    let pVal = null, r1Val = null, s1Val = null;
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      const day = new Date(b.time * 1000).toISOString().slice(0, 10);
      if (curDay !== null && day !== curDay && dayC !== null) {
        pVal = (dayH + dayL + dayC) / 3;
        r1Val = 2 * pVal - dayL;
        s1Val = 2 * pVal - dayH;
        dayH = b.high; dayL = b.low; dayC = b.close; curDay = day;
      } else {
        if (curDay === null) curDay = day;
        if (b.high > dayH) dayH = b.high;
        if (b.low < dayL) dayL = b.low;
        dayC = b.close;
      }
      pp[i] = pVal;
      r1[i] = r1Val;
      s1[i] = s1Val;
    }
    return { pp, r1, s1 };
  }

  function calcRSI(bars, period = 14) {
    const gains = new Array(bars.length).fill(0);
    const losses = new Array(bars.length).fill(0);
    for (let i = 1; i < bars.length; i++) {
      const diff = bars[i].close - bars[i - 1].close;
      gains[i] = diff > 0 ? diff : 0;
      losses[i] = diff < 0 ? -diff : 0;
    }
    const ag = rmaValues(gains, period);
    const al = rmaValues(losses, period);
    return bars.map((_, i) => {
      if (ag[i] === null || al[i] === null) return null;
      if (al[i] === 0) return 100;
      const rs = ag[i] / al[i];
      return 100 - 100 / (1 + rs);
    });
  }

  function calcMACD(bars, fast = 12, slow = 26, sig = 9) {
    const closes = bars.map(b => b.close);
    const ef = emaValues(closes, fast);
    const es = emaValues(closes, slow);
    const macd = bars.map((_, i) => (ef[i] !== null && es[i] !== null ? ef[i] - es[i] : null));
    const signal = emaValues(macd, sig);
    const hist = bars.map((_, i) => (macd[i] !== null && signal[i] !== null ? macd[i] - signal[i] : null));
    return { macd, signal, hist };
  }

  function calcStochastic(bars, kPeriod = 14, smoothK = 3, dPeriod = 3) {
    const rawK = new Array(bars.length).fill(null);
    for (let i = kPeriod - 1; i < bars.length; i++) {
      let hi = -Infinity, lo = Infinity;
      for (let j = 0; j < kPeriod; j++) {
        if (bars[i - j].high > hi) hi = bars[i - j].high;
        if (bars[i - j].low < lo) lo = bars[i - j].low;
      }
      rawK[i] = hi === lo ? 50 : ((bars[i].close - lo) / (hi - lo)) * 100;
    }
    const k = smaValues(rawK, smoothK);
    const d = smaValues(k, dPeriod);
    return { k, d };
  }

  function calcADX(bars, period = 14) {
    const tr = calcTrueRange(bars);
    const plusDM = new Array(bars.length).fill(0);
    const minusDM = new Array(bars.length).fill(0);
    for (let i = 1; i < bars.length; i++) {
      const up = bars[i].high - bars[i - 1].high;
      const dn = bars[i - 1].low - bars[i].low;
      plusDM[i] = (up > dn && up > 0) ? up : 0;
      minusDM[i] = (dn > up && dn > 0) ? dn : 0;
    }
    const atr = rmaValues(tr, period);
    const pS = rmaValues(plusDM, period);
    const mS = rmaValues(minusDM, period);
    const plusDI = new Array(bars.length).fill(null);
    const minusDI = new Array(bars.length).fill(null);
    const dx = new Array(bars.length).fill(null);
    for (let i = 0; i < bars.length; i++) {
      if (!atr[i]) continue;
      const pdi = (100 * pS[i]) / atr[i];
      const mdi = (100 * mS[i]) / atr[i];
      plusDI[i] = pdi;
      minusDI[i] = mdi;
      const sum = pdi + mdi;
      dx[i] = sum ? (100 * Math.abs(pdi - mdi)) / sum : 0;
    }
    const adx = rmaValues(dx, period);
    return { adx, plusDI, minusDI };
  }

  function calcCCI(bars, period = 20) {
    const tp = bars.map(b => (b.high + b.low + b.close) / 3);
    const ma = smaValues(tp, period);
    const out = new Array(bars.length).fill(null);
    for (let i = period - 1; i < bars.length; i++) {
      if (ma[i] === null) continue;
      let md = 0;
      for (let j = 0; j < period; j++) md += Math.abs(tp[i - j] - ma[i]);
      md /= period;
      out[i] = md === 0 ? 0 : (tp[i] - ma[i]) / (0.015 * md);
    }
    return out;
  }

  function calcWilliamsR(bars, period = 14) {
    const out = new Array(bars.length).fill(null);
    for (let i = period - 1; i < bars.length; i++) {
      let hi = -Infinity, lo = Infinity;
      for (let j = 0; j < period; j++) {
        if (bars[i - j].high > hi) hi = bars[i - j].high;
        if (bars[i - j].low < lo) lo = bars[i - j].low;
      }
      out[i] = hi === lo ? -50 : ((hi - bars[i].close) / (hi - lo)) * -100;
    }
    return out;
  }

  function calcMFI(bars, period = 14) {
    const out = new Array(bars.length).fill(null);
    const pos = new Array(bars.length).fill(0);
    const neg = new Array(bars.length).fill(0);
    for (let i = 1; i < bars.length; i++) {
      const tp = (bars[i].high + bars[i].low + bars[i].close) / 3;
      const ptp = (bars[i - 1].high + bars[i - 1].low + bars[i - 1].close) / 3;
      const mf = tp * (bars[i].volume || 1);
      if (tp > ptp) pos[i] = mf;
      else if (tp < ptp) neg[i] = mf;
    }
    for (let i = period; i < bars.length; i++) {
      let ps = 0, ns = 0;
      for (let j = 0; j < period; j++) { ps += pos[i - j]; ns += neg[i - j]; }
      out[i] = ns === 0 ? 100 : 100 - 100 / (1 + ps / ns);
    }
    return out;
  }

  function calcOBV(bars) {
    const out = new Array(bars.length).fill(0);
    for (let i = 1; i < bars.length; i++) {
      const v = bars[i].volume || 0;
      if (bars[i].close > bars[i - 1].close) out[i] = out[i - 1] + v;
      else if (bars[i].close < bars[i - 1].close) out[i] = out[i - 1] - v;
      else out[i] = out[i - 1];
    }
    return out;
  }

  function calcROC(bars, period = 12) {
    return bars.map((b, i) => {
      if (i < period || !bars[i - period].close) return null;
      return ((b.close - bars[i - period].close) / bars[i - period].close) * 100;
    });
  }

  function calcAwesomeOsc(bars) {
    const hl2 = bars.map(b => (b.high + b.low) / 2);
    const s5 = smaValues(hl2, 5);
    const s34 = smaValues(hl2, 34);
    return bars.map((_, i) => (s5[i] !== null && s34[i] !== null ? s5[i] - s34[i] : null));
  }

  const INDICATOR_CATALOG = [
    // Overlays
    { id: 'ema9', name: 'EMA 9', group: 'Overlay', pane: 'main', color: '#f59e0b', desc: 'Fast 9-period Exponential Moving Average' },
    { id: 'ema21', name: 'EMA 21', group: 'Overlay', pane: 'main', color: '#2962ff', desc: 'Swing 21-period Exponential Moving Average' },
    { id: 'ema50', name: 'EMA 50', group: 'Overlay', pane: 'main', color: '#8b5cf6', desc: 'Medium-term 50-period EMA' },
    { id: 'ema200', name: 'EMA 200', group: 'Overlay', pane: 'main', color: '#ef4444', desc: 'Institutional 200-period Trend EMA' },
    { id: 'sma20', name: 'SMA 20', group: 'Overlay', pane: 'main', color: '#0ea5e9', desc: '20-period Simple Moving Average' },
    { id: 'sma50', name: 'SMA 50', group: 'Overlay', pane: 'main', color: '#14b8a6', desc: '50-period Simple Moving Average' },
    { id: 'wma20', name: 'WMA 20', group: 'Overlay', pane: 'main', color: '#ec4899', desc: '20-period Weighted Moving Average' },
    { id: 'vwap', name: 'VWAP (Session)', group: 'Overlay', pane: 'main', color: '#f97316', desc: 'Volume Weighted Average Price (resets daily)' },
    { id: 'bb', name: 'Bollinger Bands (20, 2)', group: 'Overlay', pane: 'main', color: '#3b82f6', desc: '20-SMA with ±2σ volatility bands' },
    { id: 'supertrend', name: 'SuperTrend (10, 3)', group: 'Overlay', pane: 'main', color: '#10b981', desc: 'ATR-based directional trailing trend stop' },
    { id: 'psar', name: 'Parabolic SAR', group: 'Overlay', pane: 'main', color: '#eab308', desc: 'Wilder stop-and-reverse acceleration dots' },
    { id: 'donchian', name: 'Donchian Channel (20)', group: 'Overlay', pane: 'main', color: '#06b6d4', desc: '20-bar highest high / lowest low channel' },
    { id: 'keltner', name: 'Keltner Channel (20, 2)', group: 'Overlay', pane: 'main', color: '#6366f1', desc: 'EMA 20 ± 2×ATR volatility envelope' },
    { id: 'ichimoku', name: 'Ichimoku Cloud (9/26/52)', group: 'Overlay', pane: 'main', color: '#a855f7', desc: 'Tenkan, Kijun, Senkou Span A & B cloud lines' },
    { id: 'pivots', name: 'Daily Pivot Points (PP/R1/S1)', group: 'Overlay', pane: 'main', color: '#64748b', desc: 'Previous session floor pivots & S/R' },
    { id: 'linreg', name: 'Linear Regression (50)', group: 'Overlay', pane: 'main', color: '#d946ef', desc: '50-bar least-squares regression trendline' },
    // Sub-pane Oscillators & Momentum
    { id: 'volume', name: 'Volume Histogram', group: 'Volume', pane: 'overlay-bottom', color: '#26a69a', desc: 'Color-coded bullish/bearish volume bars' },
    { id: 'rsi', name: 'RSI (14)', group: 'Oscillator', pane: 'sub', color: '#8b5cf6', desc: 'Relative Strength Index (70 / 30 zones)' },
    { id: 'macd', name: 'MACD (12, 26, 9)', group: 'Momentum', pane: 'sub', color: '#2962ff', desc: 'MACD Line, Signal Line & Momentum Histogram' },
    { id: 'stoch', name: 'Stochastic (14, 3, 3)', group: 'Oscillator', pane: 'sub', color: '#0ea5e9', desc: '%K & %D stochastic momentum oscillator' },
    { id: 'atr', name: 'ATR (14)', group: 'Volatility', pane: 'sub', color: '#f59e0b', desc: 'Average True Range volatility measure' },
    { id: 'adx', name: 'ADX / DMI (14)', group: 'Trend', pane: 'sub', color: '#ef4444', desc: 'Trend strength (ADX) with +DI and -DI' },
    { id: 'cci', name: 'CCI (20)', group: 'Oscillator', pane: 'sub', color: '#14b8a6', desc: 'Commodity Channel Index (+100 / -100)' },
    { id: 'willr', name: 'Williams %R (14)', group: 'Oscillator', pane: 'sub', color: '#ec4899', desc: 'Overbought/oversold momentum (-20 / -80)' },
    { id: 'mfi', name: 'Money Flow Index (14)', group: 'Volume', pane: 'sub', color: '#22c55e', desc: 'Volume-weighted RSI oscillator' },
    { id: 'obv', name: 'On-Balance Volume (OBV)', group: 'Volume', pane: 'sub', color: '#06b6d4', desc: 'Cumulative buying/selling volume flow' },
    { id: 'roc', name: 'Rate of Change (12)', group: 'Momentum', pane: 'sub', color: '#f97316', desc: '12-bar percentage momentum' },
    { id: 'ao', name: 'Awesome Oscillator', group: 'Momentum', pane: 'sub', color: '#10b981', desc: 'Bill Williams 5/34 midpoint histogram' },
  ];

  function computeIndicator(id, bars) {
    if (!bars || !bars.length) return [];
    const closes = bars.map(b => b.close);
    switch (id) {
      case 'ema9': return [{ label: 'EMA 9', type: 'line', color: '#f59e0b', width: 1.5, data: toSeries(bars, emaValues(closes, 9)) }];
      case 'ema21': return [{ label: 'EMA 21', type: 'line', color: '#2962ff', width: 1.8, data: toSeries(bars, emaValues(closes, 21)) }];
      case 'ema50': return [{ label: 'EMA 50', type: 'line', color: '#8b5cf6', width: 1.8, data: toSeries(bars, emaValues(closes, 50)) }];
      case 'ema200': return [{ label: 'EMA 200', type: 'line', color: '#ef4444', width: 2, data: toSeries(bars, emaValues(closes, 200)) }];
      case 'sma20': return [{ label: 'SMA 20', type: 'line', color: '#0ea5e9', width: 1.5, data: toSeries(bars, smaValues(closes, 20)) }];
      case 'sma50': return [{ label: 'SMA 50', type: 'line', color: '#14b8a6', width: 1.8, data: toSeries(bars, smaValues(closes, 50)) }];
      case 'wma20': return [{ label: 'WMA 20', type: 'line', color: '#ec4899', width: 1.5, data: toSeries(bars, wmaValues(closes, 20)) }];
      case 'vwap': return [{ label: 'VWAP', type: 'line', color: '#f97316', width: 2, data: toSeries(bars, calcVWAP(bars)) }];
      case 'bb': {
        const b = calcBollinger(bars, 20, 2);
        return [
          { label: 'BB Upper', type: 'line', color: '#3b82f6', width: 1, style: 2, data: toSeries(bars, b.upper) },
          { label: 'BB Basis', type: 'line', color: '#60a5fa', width: 1.2, data: toSeries(bars, b.basis) },
          { label: 'BB Lower', type: 'line', color: '#3b82f6', width: 1, style: 2, data: toSeries(bars, b.lower) },
        ];
      }
      case 'supertrend': {
        const st = calcSuperTrend(bars, 10, 3);
        const up = [], dn = [];
        for (let i = 0; i < bars.length; i++) {
          if (st.values[i] === null) continue;
          const pt = { time: bars[i].time, value: +st.values[i].toFixed(6) };
          if (st.direction[i] === 1) up.push(pt);
          else dn.push(pt);
        }
        return [
          { label: 'ST Bull', type: 'line', color: '#10b981', width: 2, data: toSeries(bars, st.values.map((v, i) => (st.direction[i] === 1 ? v : null))) },
          { label: 'ST Bear', type: 'line', color: '#ef4444', width: 2, data: toSeries(bars, st.values.map((v, i) => (st.direction[i] === -1 ? v : null))) },
        ];
      }
      case 'psar': return [{ label: 'PSAR', type: 'line', color: '#eab308', width: 1, style: 3, data: toSeries(bars, calcPSAR(bars)) }];
      case 'donchian': {
        const d = calcDonchian(bars, 20);
        return [
          { label: 'DC High', type: 'line', color: '#06b6d4', width: 1.2, data: toSeries(bars, d.upper) },
          { label: 'DC Mid', type: 'line', color: '#67e8f9', width: 1, style: 2, data: toSeries(bars, d.mid) },
          { label: 'DC Low', type: 'line', color: '#06b6d4', width: 1.2, data: toSeries(bars, d.lower) },
        ];
      }
      case 'keltner': {
        const k = calcKeltner(bars, 20, 2);
        return [
          { label: 'KC High', type: 'line', color: '#6366f1', width: 1.2, data: toSeries(bars, k.upper) },
          { label: 'KC Mid', type: 'line', color: '#818cf8', width: 1, style: 2, data: toSeries(bars, k.mid) },
          { label: 'KC Low', type: 'line', color: '#6366f1', width: 1.2, data: toSeries(bars, k.lower) },
        ];
      }
      case 'ichimoku': {
        const ic = calcIchimoku(bars);
        return [
          { label: 'Tenkan (9)', type: 'line', color: '#0ea5e9', width: 1.2, data: toSeries(bars, ic.tenkan) },
          { label: 'Kijun (26)', type: 'line', color: '#ef4444', width: 1.2, data: toSeries(bars, ic.kijun) },
          { label: 'Span A', type: 'line', color: '#22c55e', width: 1, style: 2, data: toSeries(bars, ic.senkouA) },
          { label: 'Span B', type: 'line', color: '#f97316', width: 1, style: 2, data: toSeries(bars, ic.senkouB) },
        ];
      }
      case 'pivots': {
        const p = calcPivotsCPR(bars);
        return [
          { label: 'R1', type: 'line', color: '#ef4444', width: 1, style: 2, data: toSeries(bars, p.r1) },
          { label: 'Pivot', type: 'line', color: '#f59e0b', width: 1.2, style: 2, data: toSeries(bars, p.pp) },
          { label: 'S1', type: 'line', color: '#10b981', width: 1, style: 2, data: toSeries(bars, p.s1) },
        ];
      }
      case 'linreg': return [{ label: 'LinReg 50', type: 'line', color: '#d946ef', width: 1.8, data: toSeries(bars, calcLinearRegression(bars, 50)) }];
      case 'rsi': return [
        { label: 'RSI 14', type: 'line', color: '#8b5cf6', width: 1.8, data: toSeries(bars, calcRSI(bars, 14)), guides: [70, 30] },
      ];
      case 'macd': {
        const m = calcMACD(bars);
        return [
          {
            label: 'Hist',
            type: 'histogram',
            data: bars.map((b, i) => m.hist[i] === null ? null : ({
              time: b.time,
              value: +m.hist[i].toFixed(6),
              color: m.hist[i] >= 0 ? 'rgba(16, 185, 129, 0.55)' : 'rgba(239, 68, 68, 0.55)',
            })).filter(Boolean),
          },
          { label: 'MACD', type: 'line', color: '#2962ff', width: 1.6, data: toSeries(bars, m.macd) },
          { label: 'Signal', type: 'line', color: '#f97316', width: 1.4, data: toSeries(bars, m.signal) },
        ];
      }
      case 'stoch': {
        const s = calcStochastic(bars);
        return [
          { label: '%K', type: 'line', color: '#0ea5e9', width: 1.6, data: toSeries(bars, s.k), guides: [80, 20] },
          { label: '%D', type: 'line', color: '#f97316', width: 1.4, data: toSeries(bars, s.d) },
        ];
      }
      case 'atr': return [{ label: 'ATR 14', type: 'line', color: '#f59e0b', width: 1.6, data: toSeries(bars, calcATR(bars, 14)) }];
      case 'adx': {
        const a = calcADX(bars, 14);
        return [
          { label: 'ADX', type: 'line', color: '#ef4444', width: 1.8, data: toSeries(bars, a.adx), guides: [25] },
          { label: '+DI', type: 'line', color: '#10b981', width: 1.2, data: toSeries(bars, a.plusDI) },
          { label: '-DI', type: 'line', color: '#f97316', width: 1.2, data: toSeries(bars, a.minusDI) },
        ];
      }
      case 'cci': return [{ label: 'CCI 20', type: 'line', color: '#14b8a6', width: 1.6, data: toSeries(bars, calcCCI(bars, 20)), guides: [100, -100] }];
      case 'willr': return [{ label: 'W%R 14', type: 'line', color: '#ec4899', width: 1.6, data: toSeries(bars, calcWilliamsR(bars, 14)), guides: [-20, -80] }];
      case 'mfi': return [{ label: 'MFI 14', type: 'line', color: '#22c55e', width: 1.6, data: toSeries(bars, calcMFI(bars, 14)), guides: [80, 20] }];
      case 'obv': return [{ label: 'OBV', type: 'line', color: '#06b6d4', width: 1.6, data: toSeries(bars, calcOBV(bars)) }];
      case 'roc': return [{ label: 'ROC 12', type: 'line', color: '#f97316', width: 1.6, data: toSeries(bars, calcROC(bars, 12)), guides: [0] }];
      case 'ao': {
        const ao = calcAwesomeOsc(bars);
        return [{
          label: 'AO',
          type: 'histogram',
          data: bars.map((b, i) => ao[i] === null ? null : ({
            time: b.time,
            value: +ao[i].toFixed(6),
            color: (i > 0 && ao[i - 1] !== null && ao[i] >= ao[i - 1]) ? 'rgba(16,185,129,0.65)' : 'rgba(239,68,68,0.65)',
          })).filter(Boolean),
        }];
      }
      default: return [];
    }
  }

  // Pine-like / JavaScript Strategy Presets (inspired by TradingView Strategy Tester & keptaduona/wickline)
  const STRATEGY_PRESETS = {
    ema_cross: {
      name: 'EMA 9 / 21 Crossover',
      description: 'Classic trend-following crossover: Long when EMA 9 crosses above EMA 21, Exit/Short on cross below.',
      code: `// Pine-Style JS Strategy — EMA 9/21 Crossover
const fast = ta.ema(close, 9);
const slow = ta.ema(close, 21);

for (let i = 22; i < bars.length; i++) {
  if (ta.crossover(fast, slow, i)) {
    strategy.entry('Long', i, 'EMA9 > EMA21');
  } else if (ta.crossunder(fast, slow, i)) {
    strategy.exit('Exit', i, 'EMA9 < EMA21');
  }
}`,
    },
    rsi_reversion: {
      name: 'RSI (14) Mean Reversion',
      description: 'Buys oversold dips when RSI crosses above 32; books profit when RSI crosses above 68.',
      code: `// Pine-Style JS Strategy — RSI Mean Reversion
const rsi = ta.rsi(bars, 14);

for (let i = 16; i < bars.length; i++) {
  if (rsi[i - 1] !== null && rsi[i] !== null) {
    if (rsi[i - 1] < 32 && rsi[i] >= 32) {
      strategy.entry('Long', i, 'RSI Bounce');
    } else if (rsi[i - 1] < 68 && rsi[i] >= 68) {
      strategy.exit('Exit', i, 'RSI Target');
    }
  }
}`,
    },
    supertrend_adx: {
      name: 'SuperTrend (10,3) + ADX Trend',
      description: 'Enters bullish SuperTrend flips confirmed by ADX >= 20; exits on SuperTrend reversal.',
      code: `// Pine-Style JS Strategy — SuperTrend + ADX Filter
const st = ta.supertrend(bars, 10, 3);
const adx = ta.adx(bars, 14).adx;

for (let i = 20; i < bars.length; i++) {
  if (st.direction[i] === 1 && st.direction[i - 1] === -1 && (adx[i] || 0) >= 18) {
    strategy.entry('Long', i, 'ST Bull');
  } else if (st.direction[i] === -1 && st.direction[i - 1] === 1) {
    strategy.exit('Exit', i, 'ST Flip');
  }
}`,
    },
    bb_breakout: {
      name: 'Bollinger Squeeze Breakout',
      description: 'Enters when close breaks above Upper BB (20,2); exits when price closes back below Basis SMA.',
      code: `// Pine-Style JS Strategy — Bollinger Breakout
const bb = ta.bb(bars, 20, 2);

for (let i = 21; i < bars.length; i++) {
  if (bb.upper[i] && close[i] > bb.upper[i] && close[i - 1] <= bb.upper[i - 1]) {
    strategy.entry('Long', i, 'BB Break');
  } else if (bb.basis[i] && close[i] < bb.basis[i]) {
    strategy.exit('Exit', i, 'Below Basis');
  }
}`,
    },
    macd_trend: {
      name: 'MACD + EMA 50 Trend Filter',
      description: 'Takes MACD bullish crossovers only when price is trading above the 50 EMA trend filter.',
      code: `// Pine-Style JS Strategy — MACD + EMA 50 Filter
const m = ta.macd(bars, 12, 26, 9);
const trend = ta.ema(close, 50);

for (let i = 51; i < bars.length; i++) {
  if (ta.crossover(m.macd, m.signal, i) && trend[i] && close[i] > trend[i]) {
    strategy.entry('Long', i, 'MACD Bull');
  } else if (ta.crossunder(m.macd, m.signal, i)) {
    strategy.exit('Exit', i, 'MACD Cross');
  }
}`,
    },
    donchian_break: {
      name: 'Donchian 20-Bar Turtle Breakout',
      description: 'Classic Turtle Trading breakout above 20-bar high with 10-bar low trailing exit.',
      code: `// Pine-Style JS Strategy — Donchian Turtle Breakout
const dcEntry = ta.donchian(bars, 20);
const dcExit = ta.donchian(bars, 10);

for (let i = 22; i < bars.length; i++) {
  if (dcEntry.upper[i - 1] && close[i] > dcEntry.upper[i - 1]) {
    strategy.entry('Long', i, '20H Break');
  } else if (dcExit.lower[i - 1] && close[i] < dcExit.lower[i - 1]) {
    strategy.exit('Exit', i, '10L Trail');
  }
}`,
    },
  };

  function runStrategy(code, bars, initialCapital = 100000) {
    if (!bars || bars.length < 15) {
      return { ok: false, error: 'Need at least 15 candles to run strategy backtest.' };
    }
    const close = bars.map(b => b.close);
    const open = bars.map(b => b.open);
    const high = bars.map(b => b.high);
    const low = bars.map(b => b.low);
    const volume = bars.map(b => b.volume || 0);

    const ta = {
      sma: smaValues,
      ema: emaValues,
      wma: wmaValues,
      rsi: calcRSI,
      macd: calcMACD,
      bb: calcBollinger,
      supertrend: calcSuperTrend,
      atr: calcATR,
      adx: calcADX,
      donchian: calcDonchian,
      vwap: calcVWAP,
      crossover: (a, b, i) => i > 0 && a[i] !== null && b[i] !== null && a[i - 1] !== null && b[i - 1] !== null && a[i - 1] <= b[i - 1] && a[i] > b[i],
      crossunder: (a, b, i) => i > 0 && a[i] !== null && b[i] !== null && a[i - 1] !== null && b[i - 1] !== null && a[i - 1] >= b[i - 1] && a[i] < b[i],
    };

    const signals = [];
    let pos = null;
    const trades = [];
    const strategy = {
      entry(side, idx, label) {
        if (idx < 0 || idx >= bars.length) return;
        const dir = String(side || 'Long').toLowerCase() === 'short' ? 'Short' : 'Long';
        if (pos && pos.side === dir) return;
        if (pos && pos.side !== dir) strategy.exit('Flip', idx, 'Reverse');
        const b = bars[idx];
        pos = { side: dir, entryIdx: idx, entryTime: b.time, entryPrice: b.close, label: label || dir };
        signals.push({
          time: b.time,
          position: dir === 'Long' ? 'belowBar' : 'aboveBar',
          color: dir === 'Long' ? '#10b981' : '#ef4444',
          shape: dir === 'Long' ? 'arrowUp' : 'arrowDown',
          text: String(label || dir).slice(0, 14),
        });
      },
      exit(id, idx, label) {
        if (!pos || idx < 0 || idx >= bars.length || idx <= pos.entryIdx) return;
        const b = bars[idx];
        const retPct = pos.side === 'Long'
          ? ((b.close - pos.entryPrice) / pos.entryPrice) * 100
          : ((pos.entryPrice - b.close) / pos.entryPrice) * 100;
        trades.push({
          side: pos.side,
          entryTime: pos.entryTime,
          exitTime: b.time,
          entryPrice: pos.entryPrice,
          exitPrice: b.close,
          barsHeld: idx - pos.entryIdx,
          returnPct: +retPct.toFixed(3),
          entryLabel: pos.label,
          exitLabel: label || id || 'Exit',
        });
        signals.push({
          time: b.time,
          position: pos.side === 'Long' ? 'aboveBar' : 'belowBar',
          color: retPct >= 0 ? '#0ea5e9' : '#f59e0b',
          shape: 'circle',
          text: `${retPct >= 0 ? '+' : ''}${retPct.toFixed(1)}%`,
        });
        pos = null;
      },
    };

    try {
      // Restricted evaluation: shadows globals like window/document/fetch to keep user scripts pure math
      const fn = new Function(
        'bars', 'open', 'high', 'low', 'close', 'volume', 'ta', 'strategy',
        'window', 'document', 'fetch', 'XMLHttpRequest', 'localStorage',
        '"use strict";\n' + String(code || '')
      );
      fn(bars, open, high, low, close, volume, ta, strategy, undefined, undefined, undefined, undefined, undefined);
    } catch (err) {
      return { ok: false, error: 'Script error: ' + (err && err.message ? err.message : String(err)) };
    }

    // Mark-to-market open position at final candle if still open
    let openTrade = null;
    if (pos) {
      const last = bars[bars.length - 1];
      const retPct = pos.side === 'Long'
        ? ((last.close - pos.entryPrice) / pos.entryPrice) * 100
        : ((pos.entryPrice - last.close) / pos.entryPrice) * 100;
      openTrade = {
        side: pos.side,
        entryTime: pos.entryTime,
        exitTime: last.time,
        entryPrice: pos.entryPrice,
        exitPrice: last.close,
        barsHeld: bars.length - 1 - pos.entryIdx,
        returnPct: +retPct.toFixed(3),
        entryLabel: pos.label,
        exitLabel: 'Open (MTM)',
        open: true,
      };
    }

    const allTrades = openTrade ? [...trades, openTrade] : trades;
    let equity = initialCapital;
    let peak = initialCapital;
    let maxDD = 0;
    let grossProfit = 0;
    let grossLoss = 0;
    let wins = 0;
    const equityCurve = [{ time: bars[0].time, value: initialCapital }];

    for (const tr of allTrades) {
      const pnl = equity * (tr.returnPct / 100);
      tr.pnl = +pnl.toFixed(2);
      equity += pnl;
      if (equity > peak) peak = equity;
      const dd = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
      if (dd > maxDD) maxDD = dd;
      if (pnl >= 0) { grossProfit += pnl; wins++; }
      else { grossLoss += Math.abs(pnl); }
      equityCurve.push({ time: tr.exitTime, value: +equity.toFixed(2) });
    }

    const netPnl = equity - initialCapital;
    const netPct = (netPnl / initialCapital) * 100;
    const winRate = allTrades.length ? (wins / allTrades.length) * 100 : 0;
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : (grossProfit > 0 ? 99.9 : 0);

    // Lightweight Charts requires markers sorted strictly by ascending time
    signals.sort((a, b) => a.time - b.time);

    return {
      ok: true,
      markers: signals,
      trades: allTrades,
      equityCurve,
      summary: {
        initialCapital,
        finalEquity: +equity.toFixed(2),
        netPnl: +netPnl.toFixed(2),
        netPct: +netPct.toFixed(2),
        totalTrades: allTrades.length,
        wins,
        losses: allTrades.length - wins,
        winRate: +winRate.toFixed(1),
        profitFactor: +profitFactor.toFixed(2),
        maxDrawdownPct: +maxDD.toFixed(2),
      },
    };
  }

  global.IWSMIndicators = {
    CATALOG: INDICATOR_CATALOG,
    STRATEGY_PRESETS,
    heikinAshi,
    computeIndicator,
    runStrategy,
    calcRSI,
    calcMACD,
    calcBollinger,
    calcSuperTrend,
    calcVWAP,
  };
})(window);
