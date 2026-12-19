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
    'market-charts': 'Live Multi-Market Charts',
    'iv-chart-view': 'Implied Volatility Charts',
  };

  const groups = [
    ['builder-start', $('builder-start')],
    ['opstra-portfolio', $('opstra-portfolio')],
    ['options-simulator', $('options-simulator')],
    ['market-heatmap', $('market-heatmap')],
    ['market-charts', $('market-charts')],
    ['iv-chart-view', $('iv-chart-view')],
  ].filter(g => g[1]);

  const present = new Set(groups.map(g => g[0]));
  const defaultView = (groups[0] && groups[0][0]) || 'builder-start';

  const CROSS_PAGE_ROUTES = {
    'builder-start': 'strategy-builder.html#builder-start',
    'options-simulator': 'strategy-builder.html#options-simulator',
    'opstra-portfolio': 'market-analysis.html#opstra-portfolio',
    'market-heatmap': 'market-analysis.html#market-heatmap',
    'market-charts': 'market-analysis.html#market-charts',
  };

  // Shared Light/Dark theme switcher so both Strategy Lab and Market Analysis stay synced
  const themeBtn = $('theme');
  function applyTheme(mode) {
    const next = mode === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    if (themeBtn) themeBtn.textContent = next === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    try { localStorage.setItem('iwsm_theme', next); } catch {}
  }
  if (themeBtn && !themeBtn.dataset.iwsmThemeBound) {
    themeBtn.dataset.iwsmThemeBound = '1';
    try {
      applyTheme(localStorage.getItem('iwsm_theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    } catch {
      applyTheme('light');
    }
    themeBtn.addEventListener('click', () => {
      applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    });
    window.addEventListener('storage', e => {
      if (e.key === 'iwsm_theme' && (e.newValue === 'dark' || e.newValue === 'light')) {
        document.documentElement.dataset.theme = e.newValue;
        themeBtn.textContent = e.newValue === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
      }
    });
  }

  function normalizeAlias(raw) {
    const id = String(raw || '').replace(/^#/, '');
    if (id === 'builder') return 'builder-start';
    if (id === 'portfolio') return 'opstra-portfolio';
    if (id === 'simulator') return 'options-simulator';
    if (id === 'heatmap') return 'market-heatmap';
    if (id === 'charts' || id === 'chart' || id.startsWith('charts/')) return 'market-charts';
    return id;
  }

  function resolveKey(raw) {
    const id = normalizeAlias(raw);
    if (!id) return defaultView;
    if (/^iv-chart(?:\/|$)/i.test(id)) return 'iv-chart-view';
    if (present.has(id)) return id;
    if (CROSS_PAGE_ROUTES[id]) return '__redirect__:' + CROSS_PAGE_ROUTES[id];
    return defaultView;
  }

  function show() {
    const resolved = resolveKey(location.hash);
    if (resolved.startsWith('__redirect__:')) {
      const dest = resolved.slice('__redirect__:'.length);
      const curFile = (location.pathname.split('/').pop() || '').toLowerCase();
      const destFile = dest.split('#')[0].toLowerCase();
      if (curFile !== destFile) {
        location.replace(dest);
        return;
      }
    }
    if (resolved === 'iv-chart-view' && !present.has('iv-chart-view')) {
      location.replace('strategy-builder.html' + (location.hash || '#iv-chart/NIFTY'));
      return;
    }
    const key = present.has(resolved) ? resolved : defaultView;
    for (const [name, node] of groups) node.hidden = name !== key;
    if (heading && HEADINGS[key]) heading.textContent = HEADINGS[key];
    if (titleBar) titleBar.hidden = key === 'opstra-portfolio' || key === 'iv-chart-view' || key === 'market-charts';
    if (nav) {
      for (const a of nav.querySelectorAll('a')) {
        if (a.hash === '#' + key) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      }
    }
    try {
      window.dispatchEvent(new CustomEvent('iwsm:lab-view-changed', { detail: { view: key } }));
    } catch {}
    if (window.scrollY > 0 && window.scrollY < 260) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  addEventListener('hashchange', show);
  show();
})();
