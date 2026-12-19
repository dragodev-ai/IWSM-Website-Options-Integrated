/* IWSM HTTPS Enforcement & Consent-Gated Privacy-Safe Analytics */
(function () {
  'use strict';

  // 1. Safe HTTPS Enforcement (never redirects loopback or local file previews)
  try {
    const host = (location.hostname || '').toLowerCase();
    const isLocal = !host || host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local');
    if (location.protocol === 'http:' && !isLocal) {
      location.replace('https://' + location.host + location.pathname + location.search + location.hash);
      return;
    }
  } catch {}

  // 2. Consent-Gated Analytics (GA4 / Plausible optional IDs + local privacy-safe telemetry buffer)
  const EVENT_LOG_KEY = 'iwsm_analytics_events_v1';
  let externalLoaded = false;
  let analyticsConsented = false;

  function loadExternalAnalytics() {
    if (externalLoaded || !analyticsConsented) return;
    const ga4Id = window.IWSM_GA4_ID || '';
    const plausibleDomain = window.IWSM_PLAUSIBLE_DOMAIN || '';
    if (ga4Id && /^G-[A-Z0-9]+$/i.test(ga4Id)) {
      externalLoaded = true;
      const s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga4Id);
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', ga4Id, { anonymize_ip: true });
    } else if (plausibleDomain) {
      externalLoaded = true;
      const s = document.createElement('script');
      s.defer = true;
      s.dataset.domain = plausibleDomain;
      s.src = 'https://plausible.io/js/script.js';
      document.head.appendChild(s);
    }
  }

  function track(eventName, params) {
    if (!analyticsConsented) return;
    const payload = {
      event: String(eventName || 'event'),
      page: location.pathname.split('/').pop() || 'index.html',
      ts: new Date().toISOString(),
      ...(params || {}),
    };
    try {
      const list = JSON.parse(sessionStorage.getItem(EVENT_LOG_KEY) || '[]');
      list.push(payload);
      sessionStorage.setItem(EVENT_LOG_KEY, JSON.stringify(list.slice(-50)));
    } catch {}
    if (typeof window.gtag === 'function') {
      try { window.gtag('event', payload.event, params || {}); } catch {}
    }
    if (typeof window.plausible === 'function') {
      try { window.plausible(payload.event, { props: params || {} }); } catch {}
    }
  }

  function applyConsent(record) {
    analyticsConsented = !!(record && record.analytics);
    if (analyticsConsented) {
      loadExternalAnalytics();
      track('page_view', { title: document.title });
    }
  }

  window.addEventListener('iwsm:cookie-consent-changed', e => applyConsent(e.detail));
  try {
    const saved = JSON.parse(localStorage.getItem('iwsm_cookie_consent_v1') || 'null');
    if (saved) applyConsent(saved);
  } catch {}

  document.addEventListener('click', e => {
    const cta = e.target.closest('a[href*="#enquire"], .cta-primary, button[type="submit"]');
    if (cta) track('cta_click', { label: (cta.textContent || '').trim().slice(0, 60) });
  });

  window.addEventListener('iwsm:lab-view-changed', e => {
    if (e && e.detail && e.detail.view) track('lab_tab_view', { tab: e.detail.view });
  });

  window.IWSMAnalytics = { track, isEnabled: () => analyticsConsented };

  // 3. Global Accessible Success / Error Toast Feedback Helper
  let toastEl = null;
  let toastTimer = null;
  function showFeedback(kind, message) {
    try {
      if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.id = 'iwsm-feedback-toast';
        toastEl.className = 'iwsm-feedback-toast';
        toastEl.hidden = true;
        document.body.appendChild(toastEl);
      }
      const isErr = kind === 'error';
      toastEl.setAttribute('role', isErr ? 'alert' : 'status');
      toastEl.setAttribute('aria-live', isErr ? 'assertive' : 'polite');
      toastEl.className = 'iwsm-feedback-toast ' + (isErr ? 'is-error' : kind === 'info' ? 'is-info' : 'is-success');
      toastEl.textContent = (isErr ? '⚠ ' : kind === 'info' ? 'ℹ ' : '✓ ') + String(message || '');
      toastEl.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { if (toastEl) toastEl.hidden = true; }, isErr ? 4500 : 3000);
    } catch {}
  }
  window.IWSMFeedback = {
    success: msg => showFeedback('success', msg),
    error: msg => showFeedback('error', msg),
    info: msg => showFeedback('info', msg),
  };

  // 4. Automatic Copyright Year Sync
  function syncCopyrightYear() {
    const yr = String(Math.max(2026, new Date().getFullYear()));
    document.querySelectorAll('[data-iwsm-year]').forEach(el => { el.textContent = yr; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncCopyrightYear);
  else syncCopyrightYear();
})();
