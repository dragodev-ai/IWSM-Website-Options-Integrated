/**
 * Netlify Serverless Function: WhatsApp Lead Notification Dispatcher
 * Hardened with origin allowlist, rate limiting, strict payload validation,
 * bounded body size, and non-leaky error handling.
 */
'use strict';

const RECIPIENT_NUMBERS = ['918107911127', '918690211127'];
const MAX_BODY_BYTES = 8000;
const RATE_LIMIT_WINDOW_MS = 60000;
const RATE_LIMIT_MAX_PER_IP = 10;
const ipHits = new Map();

function getHeader(headers, key) {
  const matches = Object.keys(headers || {}).filter(n => n.toLowerCase() === key);
  if (matches.length !== 1) return matches.length ? 'invalid-duplicate-header' : '';
  const value = headers[matches[0]];
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeOrigin(value) {
  if (typeof value !== 'string' || !value) return '';
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

function allowedOrigins(env) {
  return [
    env.IWSM_ENQUIRY_ORIGIN,
    env.URL,
    env.DEPLOY_PRIME_URL,
    env.DEPLOY_URL,
    'https://dragodev-ai.github.io',
    'http://127.0.0.1:4174',
    'http://localhost:4174',
  ]
    .map(normalizeOrigin)
    .filter(Boolean);
}

function isPermittedOrigin(event, env) {
  if (getHeader(event.headers, 'sec-fetch-site') === 'cross-site') return false;
  const incoming = getHeader(event.headers, 'origin');
  const fetchMode = getHeader(event.headers, 'sec-fetch-mode');
  if (incoming === 'null') return false;
  if (!incoming) return !fetchMode;
  const reqOrigin = normalizeOrigin(incoming);
  if (!reqOrigin) return false;
  return allowedOrigins(env).includes(reqOrigin);
}

function withinRateLimit(event) {
  // Netlify sets x-nf-client-connection-ip itself; the first X-Forwarded-For value is client-controlled.
  const ip = getHeader(event.headers, 'x-nf-client-connection-ip') || 'unknown';
  const now = Date.now();
  const recent = (ipHits.get(ip) || []).filter(ts => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_PER_IP) return false;
  recent.push(now);
  ipHits.set(ip, recent);
  if (ipHits.size > 1000) {
    for (const [k, list] of ipHits) {
      if (!list.length || now - list[list.length - 1] >= RATE_LIMIT_WINDOW_MS) ipHits.delete(k);
    }
  }
  return true;
}

function buildHeaders(event, env) {
  const base = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Origin',
  };
  const incoming = normalizeOrigin(getHeader(event.headers, 'origin'));
  if (incoming && allowedOrigins(env).includes(incoming)) {
    base['Access-Control-Allow-Origin'] = incoming;
    base['Access-Control-Allow-Headers'] = 'Content-Type';
    base['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
  }
  return base;
}

function sanitizeText(v, maxLen) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLen);
}

exports.handler = async function (event = {}) {
  const env = process.env;
  const headers = buildHeaders(event, env);

  if (event.httpMethod === 'OPTIONS') {
    if (!isPermittedOrigin(event, env)) {
      return { statusCode: 403, headers, body: JSON.stringify({ error: 'Origin not allowed.' }) };
    }
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { ...headers, Allow: 'POST, OPTIONS' },
      body: JSON.stringify({ error: 'Method Not Allowed. Use POST.' }),
    };
  }

  if (!isPermittedOrigin(event, env)) {
    return { statusCode: 403, headers, body: JSON.stringify({ error: 'Origin not allowed.' }) };
  }

  if (!withinRateLimit(event)) {
    return { statusCode: 429, headers, body: JSON.stringify({ error: 'Too many requests. Please try again later.' }) };
  }

  const rawBody = typeof event.body === 'string' ? event.body : '';
  if (!rawBody || Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return { statusCode: rawBody ? 413 : 400, headers, body: JSON.stringify({ error: 'Invalid or oversized request payload.' }) };
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Malformed JSON body.' }) };
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Request payload must be a JSON object.' }) };
  }

  const fullName = sanitizeText(payload.full_name, 120);
  const rawPhone = sanitizeText(payload.phone, 32);
  const phoneMatch = rawPhone.replace(/[\s()-]/g, '').match(/^(?:\+?91)?([6-9]\d{9})$/);
  const email = sanitizeText(payload.email || '', 254);
  const course = sanitizeText(payload.course || 'Gamma Plan', 200);

  if (fullName.length < 2 || !phoneMatch) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: 'Valid full_name and 10-digit Indian mobile phone are required.' }),
    };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid email address.' }) };
  }

  const mobile = phoneMatch[1];
  try {
    const parsedTs = payload.timestamp ? new Date(payload.timestamp) : new Date();
    const safeDate = Number.isNaN(parsedTs.getTime()) ? new Date() : parsedTs;
    const formattedDate = safeDate.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    const message = [
      '🚨 *NEW IWSM ADMISSION ENQUIRY* 🚨',
      '────────────────────────────',
      `👤 *Student Name:* ${fullName}`,
      `📱 *Mobile Number:* +91 ${mobile}`,
      `📧 *Email:* ${email || 'Not provided'}`,
      `🎓 *Course:* ${course}`,
      `🕒 *Time (IST):* ${formattedDate}`,
      '────────────────────────────',
      `👉 *Direct WhatsApp with Student:* https://wa.me/91${mobile}?text=${encodeURIComponent(`Hi ${fullName}, thank you for enquiring about ${course} at IWSM Jaipur! When is a good time to speak?`)}`,
    ].join('\n');

    const callmebot1 = env.CALLMEBOT_KEY_8107911127 || env.CALLMEBOT_API_KEY_1;
    const callmebot2 = env.CALLMEBOT_KEY_8690211127 || env.CALLMEBOT_API_KEY_2;
    const callmebotTargets = [
      { phone: '918107911127', key: callmebot1 },
      { phone: '918690211127', key: callmebot2 },
    ].filter(t => !!t.key);

    if (callmebotTargets.length > 0) {
      await Promise.allSettled(
        callmebotTargets.map(t =>
          fetch(`https://api.callmebot.com/whatsapp.php?phone=${t.phone}&text=${encodeURIComponent(message)}&apikey=${t.key}`)
        )
      );
    }

    const gatewayUrl = env.WHATSAPP_WEBHOOK_URL;
    const gatewayToken = env.WHATSAPP_API_TOKEN;
    let gatewayDispatched = false;

    if (gatewayUrl && /^https:\/\//i.test(gatewayUrl)) {
      try {
        await fetch(gatewayUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(gatewayToken ? { Authorization: `Bearer ${gatewayToken}` } : {}),
          },
          body: JSON.stringify({
            recipients: RECIPIENT_NUMBERS,
            message,
            lead: { full_name: fullName, phone: mobile, email, course },
          }),
        });
        gatewayDispatched = true;
      } catch (err) {
        console.warn('[notify-whatsapp] Gateway dispatch warning:', err.name || 'Error');
      }
    }

    const waLinks = RECIPIENT_NUMBERS.map(num => ({
      number: num,
      link: `https://wa.me/${num}?text=${encodeURIComponent(message)}`,
    }));

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        recipients: RECIPIENT_NUMBERS,
        gatewayDispatched,
        waLinks,
        messagePreview: message,
      }),
    };
  } catch (error) {
    console.error('[notify-whatsapp] Internal dispatch error:', error && error.name ? error.name : 'UnknownError');
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Unable to dispatch notification right now.' }),
    };
  }
};
