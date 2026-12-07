(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const nav = document.querySelector('.lab-jumps');
  const titleBar = $('lab-terminal-title');
  const heading = $('lab-main-heading');

  const HEADINGS = {
    'builder-start': 'Options Strategy Builder',
    'opstra-portfolio': 'Options Portfolio',
    'options-simulator': 'Options Simulator',
    'historical-lab': 'Historical Backtest',
    'strategy-comparison': 'Compare Strategies',
    'options-research': 'Options Research',
    'strategy-tools': 'Strategy Screener',
    'market-heatmap': 'Indian Stock Market Heatmap',
  };

  const groups = [
    ['builder-start', $('builder-start')],
    ['opstra-portfolio', $('opstra-portfolio')],
    ['options-simulator', $('options-simulator')],
    ['historical-lab', $('historical-lab')],
    ['strategy-comparison', $('strategy-comparison')],
    ['options-research', $('options-research')],
    ['strategy-tools', $('strategy-tools')],
    ['market-heatmap', $('market-heatmap')],
  ].filter(g => g[1]);

  const advanced = $('advanced-research');
  if (advanced && $('options-research')) $('options-research').append(advanced);

  function resolveKey(raw) {
    const id = String(raw || '').replace(/^#/, '');
    if (id === 'builder') return 'builder-start';
    if (id === 'portfolio') return 'opstra-portfolio';
    if (id === 'local-archive') return 'historical-lab';
    if (id === 'advanced-research') return 'options-research';
    if (id === 'heatmap') return 'market-heatmap';
    return groups.some(g => g[0] === id) ? id : 'builder-start';
  }

  function show() {
    const key = resolveKey(location.hash);
    for (const [name, node] of groups) node.hidden = name !== key;
    if (heading && HEADINGS[key]) heading.textContent = HEADINGS[key];
    if (titleBar) titleBar.hidden = key === 'opstra-portfolio';
    if (nav) {
      for (const a of nav.querySelectorAll('a')) {
        if (a.hash === '#' + key) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      }
    }
  }

  addEventListener('hashchange', show);
  show();
})();
