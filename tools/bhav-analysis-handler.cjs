'use strict';
const cp = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function resolvePython(root) {
  const candidates = [
    process.env.IWSM_PYTHON_PATH,
    path.join(root, 'ui-elements/finstack-mcp/.venv/Scripts/python.exe'),
    path.join(root, 'backend/aliceblue/.venv/Scripts/python.exe'),
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return 'python';
}

module.exports = async (req, res) => {
  const reply = (s, d) => {
    res.writeHead(s, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(JSON.stringify(d));
  };
  if (req.method !== 'POST') return reply(405, { success: false, error: 'Use POST.' });
  let size = 0;
  const chunks = [];
  try {
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 32000) return reply(413, { success: false, error: 'Request too large.' });
      chunks.push(chunk);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!Array.isArray(data.pnls) || data.pnls.length > 500) {
      return reply(400, { success: false, error: 'Invalid replay list.' });
    }
    const root = path.resolve(__dirname, '..');
    const python = resolvePython(root);
    const result = await new Promise((resolve, reject) => {
      const child = cp.execFile(
        python,
        [path.join(root, 'tools/bhav-analysis.py')],
        { windowsHide: true, timeout: 15000, maxBuffer: 1024 * 1024, env: { ...process.env, PYTHONUTF8: '1' } },
        (err, out) => {
          if (err) return reject(err);
          try { resolve(JSON.parse(out)); } catch (e) { reject(e); }
        }
      );
      child.stdin.on('error', () => {});
      child.stdin.end(JSON.stringify(data));
    });
    reply(result.success ? 200 : 400, result);
  } catch {
    reply(400, { success: false, error: 'Unable to analyze this replay series.' });
  }
};
