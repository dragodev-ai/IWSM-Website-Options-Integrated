// Local-only IWSM preview. The new NSE/BSE API requires no credentials.
// Optional private configuration files may enable the older providers.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const enquiryConfigPath = process.env.IWSM_ENQUIRY_CONFIG || path.join(process.env.LOCALAPPDATA || path.join(require('node:os').homedir(), 'AppData', 'Local'), 'IWSM', 'monthly-enquiries.json');

function optionalRequire(modPath) {
  try { return require(modPath); } catch (err) {
    if (err && err.code === 'MODULE_NOT_FOUND') return null;
    throw err;
  }
}

function loadPrivateEnquiryEnv(configPath) {
  const env = { ...process.env };
  try {
    const acctPath = path.join(root, 'js/account-config.js');
    if (fs.existsSync(acctPath)) {
      const publicSource = fs.readFileSync(acctPath, 'utf8');
      env.SUPABASE_URL = env.SUPABASE_URL || publicSource.match(/url\s*:\s*['"]([^'"]+)['"]/)?.[1];
      env.SUPABASE_ANON_KEY = env.SUPABASE_ANON_KEY || publicSource.match(/key\s*:\s*['"]([^'"]+)['"]/)?.[1];
    }
    if (configPath && path.isAbsolute(configPath) && fs.existsSync(configPath)) {
      const resolved = fs.realpathSync(configPath), rootReal = fs.realpathSync(root);
      const rel = path.relative(rootReal, resolved);
      if (rel && (rel.startsWith('..' + path.sep) || rel === '..' || path.isAbsolute(rel)) && fs.statSync(resolved).size <= 8192) {
        const parsed = JSON.parse(fs.readFileSync(resolved, 'utf8'));
        for (const k of ['IWSM_MONTHLY_SCRIPT_URL', 'IWSM_MONTHLY_SCRIPT_TOKEN', 'IWSM_ENQUIRY_ORIGIN']) {
          if (typeof parsed?.[k] === 'string' && !env[k]) env[k] = parsed[k];
        }
      }
    }
  } catch {}
  return env;
}

function readRawBody(req, maxBytes = 16384) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) { req.destroy(); return reject(Object.assign(Error('Request too large'), { statusCode: 413 })); }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function buildFallbackNetlifyRoute(fnModulePath, extraAllowedOrigins = []) {
  const mod = optionalRequire(fnModulePath);
  if (!mod) return (req, res) => { res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify({ success: false, error: 'Endpoint unavailable in this environment.' })); };
  return async (req, res) => {
    try {
      const body = req.method === 'POST' ? await readRawBody(req, 16384) : '';
      const env = loadPrivateEnquiryEnv(enquiryConfigPath);
      const handler = typeof mod.createHandler === 'function'
        ? mod.createHandler({ env, additionalAllowedOrigins: extraAllowedOrigins })
        : mod.handler;
      const result = await handler({ httpMethod: req.method, headers: req.headers, body });
      res.writeHead(result.statusCode || 200, result.headers || { 'Content-Type': 'application/json' });
      res.end(result.body || '');
    } catch (err) {
      res.writeHead(err?.statusCode || 500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ success: false, error: err?.statusCode ? err.message : 'Request failed.' }));
    }
  };
}

const enquiryMod = optionalRequire('./enquiry-preview-handler.cjs');
const enquiryRoute = enquiryMod
  ? enquiryMod.createPreviewHandler({ websiteRoot: root, configPath: enquiryConfigPath })
  : buildFallbackNetlifyRoute(path.join(root, 'netlify/functions/collect-enquiry.js'), ['http://127.0.0.1:4174', 'http://localhost:4174']);
const loginMod = optionalRequire('./login-preview-handler.cjs');
const loginRoute = loginMod
  ? loginMod({ websiteRoot: root, configPath: enquiryConfigPath })
  : buildFallbackNetlifyRoute(path.join(root, 'netlify/functions/login-report.js'), ['http://127.0.0.1:4174', 'http://localhost:4174']);
const whatsappRoute = buildFallbackNetlifyRoute(path.join(root, 'netlify/functions/notify-whatsapp.js'));

const retiredHandler = async () => ({
  statusCode: 410,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify({ success: false, error: 'This legacy market-data endpoint has been retired. Use the Strategy Lab live/archive endpoints.' }),
});
const nseHistory = optionalRequire(root + '/netlify/functions/nse-history.js')?.handler || (async () => ({
  statusCode: 503,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify({ success: false, error: 'Direct NSE ZIP download helper is not installed in this checkout; use the local archive or CSV/Excel import.' }),
}));
const finstack = optionalRequire(root + '/netlify/functions/finstack-data.js')?.handler || retiredHandler;
const stockMarket = optionalRequire(root + '/netlify/functions/indian-stock-market.js')?.handler || retiredHandler;
const quote = optionalRequire(root + '/netlify/functions/marketstack-quotes.js')?.handler || retiredHandler;
const indianReference = optionalRequire(root + '/netlify/functions/bharatstock-reference.js')?.handler || retiredHandler;
const mime = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.csv': 'text/csv; charset=utf-8' };

const DEFAULT_TRUSTED_ORIGINS = new Set(['https://dragodev-ai.github.io']);

function isAllowedOrigin(origin) {
  if (!origin || origin === 'null') return false;
  if (/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin)) return true;
  if (DEFAULT_TRUSTED_ORIGINS.has(origin.toLowerCase())) return true;
  const extras = (process.env.IWSM_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  return extras.includes(origin);
}

function applyLoopbackCors(req, res) {
  const origin = req.headers.origin || '';
  if (isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Secret');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    res.setHeader('Vary', 'Origin');
  }
}

// DNS-rebinding guard: when bound to this computer only, answer only requests addressed to it.
function isAllowedHost(req) {
  if (process.env.IWSM_BIND_HOST === '0.0.0.0') return true;
  let host = String(req.headers.host || '').trim().toLowerCase();
  host = host.startsWith('[') ? host.slice(1, host.indexOf(']')) : host.replace(/:\d+$/, '');
  return host === '127.0.0.1' || host === 'localhost' || host === '::1';
}

const server = http.createServer(async (req, res) => {
  try {
  if (!isAllowedHost(req)) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Host not allowed'); }
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/functions/')) {
    applyLoopbackCors(req, res);
    if (req.method === 'OPTIONS' && !url.pathname.startsWith('/api/aliceblue/') && !url.pathname.startsWith('/api/heatmap/') && !url.pathname.startsWith('/api/charts/')) {
      res.writeHead(204);
      return res.end();
    }
  }
  if (url.pathname === '/.netlify/functions/collect-enquiry') return enquiryRoute(req, res);
  if (url.pathname === '/.netlify/functions/login-report') return loginRoute(req, res);
  if (url.pathname === '/.netlify/functions/notify-whatsapp') return whatsappRoute(req, res);
  if (url.pathname.startsWith('/api/aliceblue/')) return require('./aliceblue-preview-proxy.cjs')(req, res, url);
  if (url.pathname.startsWith('/api/heatmap/')) return require('./heatmap-preview-proxy.cjs').httpProxy(req, res, url);
  if (url.pathname.startsWith('/api/charts/')) return require('./heatmap-preview-proxy.cjs').httpProxy(req, res, url);
  if (url.pathname === '/api/algo-strategy') return require('./algo-strategy-handler.cjs')(req, res);
  if (url.pathname === '/api/bhav-analysis') {
    const bhav = optionalRequire('./bhav-analysis-handler.cjs');
    if (bhav) return bhav(req, res);
    res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ success: false, error: 'Bhav analysis helper is not installed in this checkout.' }));
  }
  if (url.pathname === '/api/candle-library') return require('./candle-library-handler.cjs')(req, res, url);
  if (url.pathname === '/api/nse-reference') {
    const mcp = optionalRequire('./nse-official-mcp.cjs');
    if (mcp?.handler) return mcp.handler(req, res, url);
    res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ success: false, error: 'Official NSE MCP reference helper is not installed in this checkout.' }));
  }
  if (url.pathname === '/api/nse-library') return require('./nse-library-handler.cjs')(req, res, url);
  if (url.pathname === '/.netlify/functions/nse-history') { const result = await nseHistory({ httpMethod: req.method, queryStringParameters: Object.fromEntries(url.searchParams) }); res.writeHead(result.statusCode, result.headers); return res.end(result.body); }
  if (url.pathname === '/.netlify/functions/finstack-data') { const result = await finstack({ httpMethod: req.method, queryStringParameters: Object.fromEntries(url.searchParams) }); res.writeHead(result.statusCode, result.headers); return res.end(result.body); }
  if (url.pathname === '/.netlify/functions/indian-stock-market') { const result = await stockMarket({ httpMethod: req.method, queryStringParameters: Object.fromEntries(url.searchParams) }); res.writeHead(result.statusCode, result.headers); return res.end(result.body); }
  if (url.pathname === '/.netlify/functions/marketstack-quotes') { const result = await quote({ httpMethod: req.method, queryStringParameters: Object.fromEntries(url.searchParams) }); res.writeHead(result.statusCode, result.headers); return res.end(result.body); }
  if (url.pathname === '/.netlify/functions/bharatstock-reference') { const result = await indianReference({ httpMethod: req.method, queryStringParameters: Object.fromEntries(url.searchParams) }); res.writeHead(result.statusCode, result.headers); return res.end(result.body); }
  let pathname; try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
  if (pathname === '/') pathname = '/index.html';
  const allowed = /^\/(index\.html|reviews\.html|strategy-builder\.html|market-analysis\.html|terms\.html|404\.html|social-preview\.html|favicon\.ico|apple-touch-icon\.png|site\.webmanifest|robots\.txt|sitemap\.xml|llms\.txt|llms-full\.txt|(?:css|js|assets|BANNERS)\/[^\\]*)$/i.test(pathname) && !pathname.split('/').some(part => part.startsWith('.'));
  const target = path.resolve(root, '.' + pathname);
  if (!allowed || !target.toLowerCase().startsWith(path.resolve(root).toLowerCase() + path.sep)) {
    const custom404 = path.join(root, '404.html');
    if (fs.existsSync(custom404) && (req.headers.accept || '').includes('text/html')) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      return fs.createReadStream(custom404).pipe(res);
    }
    res.writeHead(404);
    return res.end('Not found');
  }
  try { const stat = fs.statSync(target); if (!stat.isFile()) throw Error(); res.writeHead(200, { 'Content-Type': mime[path.extname(target).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' }); fs.createReadStream(target).pipe(res); } catch { res.writeHead(404); res.end('Not found'); }
  } catch (err) {
    if (!res.headersSent) { res.writeHead(500, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify({ detail: 'Internal preview error' })); }
    else { try { res.end(); } catch {} }
  }
});
server.on('upgrade', (req, socket, head) => {
  if (!isAllowedHost(req)) { socket.destroy(); return; }
  require('./heatmap-preview-proxy.cjs').wsProxy(req, socket, head);
});
const bindHost = process.env.IWSM_BIND_HOST === '0.0.0.0' ? '0.0.0.0' : '127.0.0.1';
server.listen(4174, bindHost, () => console.log(`IWSM Strategy Lab: http://127.0.0.1:4174/strategy-builder.html (bound to ${bindHost})`));
