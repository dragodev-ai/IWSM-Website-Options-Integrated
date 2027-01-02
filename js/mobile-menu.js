/* Universal Accessible Mobile Navigation Drawer for all IWSM pages */
(function () {
  'use strict';

  function init() {
    // index.html already has its own .mobile-nav-drawer managed by js/main.js
    if (document.querySelector('.mobile-nav-drawer')) return;

    const headerTarget =
      document.querySelector('.lab-header nav') ||
      document.querySelector('.hdr .nav') ||
      document.querySelector('.site-header .header-actions') ||
      document.querySelector('header');
    if (!headerTarget) return;

    const currentFile = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    const currentHash = (location.hash || '').toLowerCase();

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'iwsm-mob-toggle';
    toggleBtn.id = 'iwsm-mob-menu-btn';
    toggleBtn.setAttribute('aria-label', 'Open navigation menu');
    toggleBtn.setAttribute('aria-expanded', 'false');
    toggleBtn.setAttribute('aria-controls', 'iwsm-mob-drawer');
    toggleBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>';
    headerTarget.appendChild(toggleBtn);

    const backdrop = document.createElement('div');
    backdrop.className = 'iwsm-mob-backdrop';
    backdrop.hidden = true;

    const links = [
      { href: 'index.html', label: 'Home' },
      { href: 'index.html#plans', label: 'Courses & Gamma Plan' },
      { href: 'strategy-builder.html', label: 'Strategy Lab (Builder & Simulator)' },
      { href: 'market-analysis.html', label: 'Market Analysis (Portfolio & Heatmap)' },
      { href: 'market-analysis.html#market-charts', label: 'Live Multi-Market Charts' },
      { href: 'reviews.html', label: 'Student Reviews (4.9★)' },
      { href: 'terms.html', label: 'Terms, Refund & Privacy' },
    ];

    const drawer = document.createElement('aside');
    drawer.id = 'iwsm-mob-drawer';
    drawer.className = 'iwsm-mob-drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', 'Mobile site navigation');
    drawer.hidden = true;

    const isDark = () =>
      document.documentElement.dataset.theme === 'dark' ||
      (document.body.classList.contains('iwsm-reviews') && document.documentElement.dataset.theme !== 'light');

    const logoSrc = isDark() ? 'assets/assets/iwsm-logo-dark-web.webp' : 'assets/assets/iwsm-logo-light-web.webp';

    drawer.innerHTML = `
      <div class="iwsm-mob-head">
        <a class="iwsm-mob-brand" href="index.html" aria-label="IWSM Jaipur Home">
          <img id="iwsm-mob-logo" src="${logoSrc}" alt="Institute of World Stock Market (IWSM) logo" width="52" height="34">
          <span>IWSM Jaipur</span>
        </a>
        <button type="button" class="iwsm-mob-close" id="iwsm-mob-close" aria-label="Close navigation menu">&times;</button>
      </div>
      <nav class="iwsm-mob-links" aria-label="Mobile menu links">
        ${links
          .map(l => {
            const targetFile = l.href.split('#')[0].toLowerCase();
            const targetHash = l.href.includes('#') ? '#' + l.href.split('#')[1].toLowerCase() : '';
            const hasExactHashLink = links.some(x => {
              const xf = x.href.split('#')[0].toLowerCase();
              const xh = x.href.includes('#') ? '#' + x.href.split('#')[1].toLowerCase() : '';
              return xh && xf === currentFile && xh === currentHash;
            });
            const active =
              (targetHash && currentFile === targetFile && currentHash === targetHash) ||
              (!targetHash && currentFile === targetFile && (!currentHash || !hasExactHashLink));
            return `<a href="${l.href}"${active ? ' aria-current="page"' : ''}>${l.label}</a>`;
          })
          .join('')}
      </nav>
      <div class="iwsm-mob-contact">
        <a class="iwsm-mob-phone" href="tel:+918107911127">Call Admissions: +91 81079 11127</a>
        <a class="iwsm-mob-mail" href="mailto:iwsm.official.global@gmail.com">iwsm.official.global@gmail.com</a>
        <a class="iwsm-mob-cta" href="index.html#enquire">Book Free Counselling →</a>
      </div>
    `;

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    const closeBtn = drawer.querySelector('#iwsm-mob-close');

    function open() {
      const logoEl = drawer.querySelector('#iwsm-mob-logo');
      if (logoEl) {
        logoEl.src = isDark() ? 'assets/assets/iwsm-logo-dark-web.webp' : 'assets/assets/iwsm-logo-light-web.webp';
      }
      backdrop.hidden = false;
      drawer.hidden = false;
      toggleBtn.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
      closeBtn.focus();
    }

    function close() {
      backdrop.hidden = true;
      drawer.hidden = true;
      toggleBtn.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
      toggleBtn.focus();
    }

    toggleBtn.addEventListener('click', () => (drawer.hidden ? open() : close()));
    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', close);
    drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', close));
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !drawer.hidden) close();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
