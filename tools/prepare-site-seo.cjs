'use strict';
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');

const DEFAULT_GH_BASE = 'https://dragodev-ai.github.io/IWSM-Website-Options-Integrated';

// Run at deployment with SITE_URL, Netlify's primary URL, or --url <public origin>.
// Rewrites canonical, hreflang (en-IN / x-default), OG/Twitter URLs, JSON-LD @graph URIs,
// sitemap.xml, robots.txt, llms.txt, and llms-full.txt cleanly for any custom HTTPS domain.
function prepareSeo({ root = path.resolve(__dirname, '..'), siteUrl } = {}) {
  if (!siteUrl) {
    return { skipped: true, reason: 'No public SITE_URL supplied; keeping configured canonical URLs and sitemap.' };
  }
  const origin = new URL(siteUrl);
  const host = origin.hostname.toLowerCase();
  const cleanPath = origin.pathname.replace(/\/+$/, '');
  if (
    origin.protocol !== 'https:' ||
    origin.username ||
    origin.password ||
    origin.port ||
    origin.search ||
    origin.hash ||
    net.isIP(host) ||
    host === 'localhost' ||
    !host.includes('.') ||
    /\.(?:local|localhost|internal)$/.test(host) ||
    host.startsWith('[')
  ) {
    throw new Error('SITE_URL must be a public HTTPS origin without credentials, query, fragment, or port.');
  }
  const newBase = origin.origin + cleanPath;
  const targets = [
    'index.html',
    'reviews.html',
    'strategy-builder.html',
    'sitemap.xml',
    'robots.txt',
    'llms.txt',
    'llms-full.txt',
  ];

  // Detect existing canonical base from index.html or default to GitHub Pages base
  const idxRaw = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const canonM = idxRaw.match(/<link[^>]*rel=["']canonical["'][^>]*href=["'](https:\/\/[^"']+?)\/?["']/i);
  const oldBase = canonM ? canonM[1].replace(/\/+$/, '') : DEFAULT_GH_BASE;

  if (oldBase === newBase) {
    return { skipped: false, origin: newBase, pages: [newBase + '/', newBase + '/reviews.html', newBase + '/strategy-builder.html'] };
  }

  const updates = [];
  for (const rel of targets) {
    const fp = path.join(root, rel);
    if (!fs.existsSync(fp)) continue;
    const raw = fs.readFileSync(fp, 'utf8');
    const next = raw.split(oldBase).join(newBase);
    // Validate JSON-LD in HTML files before writing
    if (rel.endsWith('.html')) {
      for (const m of next.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
        JSON.parse(m[1]);
      }
    }
    updates.push([fp, next]);
  }
  for (const [fp, next] of updates) {
    fs.writeFileSync(fp, next, 'utf8');
  }
  return {
    skipped: false,
    origin: newBase,
    pages: [newBase + '/', newBase + '/reviews.html', newBase + '/strategy-builder.html'],
  };
}

module.exports = { prepareSeo };
if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const option = name => {
      const i = args.indexOf(name);
      if (i < 0) return undefined;
      if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(name + ' needs a value');
      return args[i + 1];
    };
    const result = prepareSeo({
      root: option('--root') || path.resolve(__dirname, '..'),
      siteUrl: option('--url') || process.env.SITE_URL || process.env.URL,
    });
    console.log(result.skipped ? result.reason : 'Prepared canonical, hreflang, schema, sitemap, robots & llms.txt for ' + result.origin);
  } catch (error) {
    console.error('SEO preparation failed: ' + error.message);
    process.exitCode = 1;
  }
}
