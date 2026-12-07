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
    'market-heatmap': 'Indian Stock Market Heatmap',
    'iv-chart-view': 'Implied Volatility Charts',
  };

  const groups = [
    ['builder-start', $('builder-start')],
    ['opstra-portfolio', $('opstra-portfolio')],
    ['options-simulator', $('options-simulator')],
    ['market-heatmap', $('market-heatmap')],
    ['iv-chart-view', $('iv-chart-view')],
  ].filter(g => g[1]);

  function resolveKey(raw) {
    const id = String(raw || '').replace(/^#/, '');
    if (id === 'builder') return 'builder-start';
    if (id === 'portfolio') return 'opstra-portfolio';
    if (id === 'simulator') return 'options-simulator';
    if (id === 'heatmap') return 'market-heatmap';
    if (/^iv-chart(?:\/|$)/i.test(id)) return 'iv-chart-view';
    return groups.some(g => g[0] === id) ? id : 'builder-start';
  }

  function show() {
    const key = resolveKey(location.hash);
    for (const [name, node] of groups) node.hidden = name !== key;
    if (heading && HEADINGS[key]) heading.textContent = HEADINGS[key];
    if (titleBar) titleBar.hidden = key === 'opstra-portfolio' || key === 'iv-chart-view';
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
