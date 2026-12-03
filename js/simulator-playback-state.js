(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IWSMSimulatorPlayback = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const ALL_TIMEFRAMES = [1, 5, 15, 30, 1440];
  function describe({ kind, frames = [], cursor, exchange = 'nse_fo', base = 1, activeTimeframe = 5 }) {
    const single = frames.length < 2;
    const atEnd = cursor === frames.at(-1);
    const atStart = cursor === frames[0];
    const supported = single ? [] : kind === 'daily' ? [1440] : ALL_TIMEFRAMES.filter(n => n === 1440 || (n >= base && (n % base === 0 || base === 1)));
    const tfLabel = activeTimeframe === 1440 ? '1 Day' : activeTimeframe + ' Min';
    const notice = single
      ? 'Point-in-time option chain loaded. Select a timeframe to replay.'
      : kind === 'daily'
      ? 'Daily EOD closes active (1 Day steps).'
      : atEnd
      ? 'End of simulation window (' + tfLabel + '). Click PLAY to restart.'
      : 'Intraday ' + base + 'm data active (' + tfLabel + ' timeframe).';
    return {
      single,
      atEnd,
      atStart,
      supported,
      selectableTimeframes: ALL_TIMEFRAMES,
      canPlay: !single,
      restart: !single && atEnd,
      action: '',
      notice,
    };
  }
  return { describe, ALL_TIMEFRAMES };
});
