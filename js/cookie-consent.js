/* IWSM Cookie Consent Manager — gates optional analytics until user consents */
(function () {
  'use strict';

  const KEY = 'iwsm_cookie_consent_v1';

  function readConsent() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      return obj && typeof obj === 'object' ? obj : null;
    } catch {
      return null;
    }
  }

  function saveConsent(analyticsAllowed) {
    const record = {
      essential: true,
      analytics: !!analyticsAllowed,
      updatedAt: new Date().toISOString(),
    };
    try { localStorage.setItem(KEY, JSON.stringify(record)); } catch {}
    window.dispatchEvent(new CustomEvent('iwsm:cookie-consent-changed', { detail: record }));
    return record;
  }

  function ensureBanner() {
    let el = document.getElementById('iwsm-cookie-banner');
    if (el) return el;
    el = document.createElement('aside');
    el.id = 'iwsm-cookie-banner';
    el.className = 'iwsm-cookie-banner';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Cookie and privacy preferences');
    el.innerHTML = `
      <div class="iwsm-cookie-copy">
        <strong>We respect your privacy</strong>
        IWSM uses essential browser storage for your theme, options portfolio, and chart drawings. With your permission, we also enable privacy-friendly analytics to improve course and lab performance. Read our <a href="terms.html#cookies">Cookie &amp; Privacy Policy</a>.
      </div>
      <div class="iwsm-cookie-actions">
        <button type="button" class="iwsm-cookie-btn" id="iwsm-cookie-essential">Essential Only</button>
        <button type="button" class="iwsm-cookie-btn is-primary" id="iwsm-cookie-accept">Accept All</button>
      </div>
    `;
    document.body.appendChild(el);

    el.querySelector('#iwsm-cookie-essential').addEventListener('click', () => {
      saveConsent(false);
      el.hidden = true;
      if (window.IWSMFeedback) window.IWSMFeedback.success('Saved: Essential cookies only.');
    });
    el.querySelector('#iwsm-cookie-accept').addEventListener('click', () => {
      saveConsent(true);
      el.hidden = true;
      if (window.IWSMFeedback) window.IWSMFeedback.success('Saved: All cookie preferences accepted.');
    });
    return el;
  }

  function init() {
    const existing = readConsent();
    if (!existing) {
      ensureBanner().hidden = false;
    } else {
      window.dispatchEvent(new CustomEvent('iwsm:cookie-consent-changed', { detail: existing }));
    }
    document.addEventListener('click', e => {
      const trigger = e.target.closest('[data-cookie-settings]');
      if (trigger) {
        e.preventDefault();
        ensureBanner().hidden = false;
      }
    });
  }

  window.IWSMConsent = {
    get: readConsent,
    set: saveConsent,
    openPreferences: () => { ensureBanner().hidden = false; },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
