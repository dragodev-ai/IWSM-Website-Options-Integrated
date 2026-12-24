'use strict';
const fs = require('node:fs');
const path = require('node:path');

function resolveMainRepoRoot(repoRoot) {
  const gitEntry = path.join(repoRoot, '.git');
  try {
    if (fs.existsSync(gitEntry) && fs.statSync(gitEntry).isFile()) {
      const raw = fs.readFileSync(gitEntry, 'utf8').trim();
      if (/^gitdir:/i.test(raw)) {
        const gitdirRaw = raw.slice(raw.indexOf(':') + 1).trim();
        const gitdir = path.isAbsolute(gitdirRaw) ? gitdirRaw : path.resolve(repoRoot, gitdirRaw);
        const commonFile = path.join(gitdir, 'commondir');
        if (fs.existsSync(commonFile)) {
          const commonRaw = fs.readFileSync(commonFile, 'utf8').trim();
          const commonDir = path.isAbsolute(commonRaw) ? commonRaw : path.resolve(gitdir, commonRaw);
          if (path.basename(commonDir) === '.git' && fs.existsSync(path.dirname(commonDir))) {
            return path.dirname(commonDir);
          }
        }
        const parent = path.dirname(gitdir);
        const grand = path.dirname(parent);
        if (path.basename(parent) === 'worktrees' && path.basename(grand) === '.git') {
          return path.dirname(grand);
        }
      }
    }
  } catch {}
  return repoRoot;
}

function richness(dir) {
  try {
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return -1;
  } catch {
    return -1;
  }
  let score = 0;
  try {
    if (fs.existsSync(path.join(dir, 'processed/options_1min/options'))) score += 1000;
  } catch {}
  try {
    const st = fs.statSync(path.join(dir, 'nifty-backup/nifty.sqlite3'));
    score += st.size > 1000000 ? 500 : 50;
  } catch {}
  try {
    const st = fs.statSync(path.join(dir, 'nse-derivatives/archive.sqlite3'));
    score += st.size > 1000000 ? 400 : st.size > 200000 ? 100 : 10;
  } catch {}
  return score;
}

function resolveMarketDataDir(repoRoot) {
  if (process.env.IWSM_MARKET_DATA_DIR && process.env.IWSM_MARKET_DATA_DIR.trim()) {
    return process.env.IWSM_MARKET_DATA_DIR.trim();
  }
  const localDir = path.join(repoRoot, 'market-data');
  const mainRoot = resolveMainRepoRoot(repoRoot);
  const mainDir = path.join(mainRoot, 'market-data');
  if (mainDir !== localDir && richness(mainDir) > richness(localDir)) {
    return mainDir;
  }
  return localDir;
}

module.exports = { resolveMainRepoRoot, resolveMarketDataDir };
