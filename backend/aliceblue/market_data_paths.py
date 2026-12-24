"""Shared market-data & main-repo root resolver (worktree-aware).

Ensures all local historical stores (`nse-derivatives/archive.sqlite3`,
`nifty-backup/nifty.sqlite3`, `processed/options_1min/`, `candle-library.sqlite3`)
and optional local `.env` files resolve seamlessly whether the server runs from
the primary repository checkout (`D:\\IWSM WEBSITE`) or a git worktree checkout.
"""
from __future__ import annotations

import os
from pathlib import Path

WORKTREE_ROOT = Path(__file__).resolve().parents[2]


def resolve_main_repo_root(repo_root: Path = WORKTREE_ROOT) -> Path:
    """Return the main git working tree root when running inside a git worktree."""
    git_entry = repo_root / '.git'
    if git_entry.is_file():
        try:
            raw = git_entry.read_text(encoding='utf-8', errors='ignore').strip()
            if raw.lower().startswith('gitdir:'):
                gitdir_raw = raw.split(':', 1)[1].strip()
                gitdir = Path(gitdir_raw)
                if not gitdir.is_absolute():
                    gitdir = (repo_root / gitdir).resolve()
                commondir_file = gitdir / 'commondir'
                if commondir_file.is_file():
                    common_raw = commondir_file.read_text(encoding='utf-8', errors='ignore').strip()
                    common_dir = Path(common_raw)
                    if not common_dir.is_absolute():
                        common_dir = (gitdir / common_dir).resolve()
                    if common_dir.name == '.git' and common_dir.parent.is_dir():
                        return common_dir.parent
                if gitdir.parent.name == 'worktrees' and gitdir.parent.parent.name == '.git':
                    return gitdir.parent.parent.parent
        except OSError:
            pass
    return repo_root


def _market_data_richness(folder: Path) -> int:
    """Score how complete a `market-data` directory is so full 5-year stores win over sparse worktree caches."""
    if not folder.is_dir():
        return -1
    score = 0
    if (folder / 'processed' / 'options_1min' / 'options').is_dir():
        score += 1000
    nifty_db = folder / 'nifty-backup' / 'nifty.sqlite3'
    if nifty_db.is_file():
        try:
            if nifty_db.stat().st_size > 1_000_000:
                score += 500
            else:
                score += 50
        except OSError:
            pass
    arch_db = folder / 'nse-derivatives' / 'archive.sqlite3'
    if arch_db.is_file():
        try:
            sz = arch_db.stat().st_size
            if sz > 1_000_000:
                score += 400
            elif sz > 200_000:
                score += 100
            else:
                score += 10
        except OSError:
            pass
    return score


def resolve_market_data_dir(repo_root: Path = WORKTREE_ROOT) -> Path:
    """Return the active `market-data` directory, preferring env override then the richest local/main-repo store."""
    env_dir = (os.environ.get('IWSM_MARKET_DATA_DIR') or '').strip()
    if env_dir:
        return Path(env_dir)

    local_dir = repo_root / 'market-data'
    main_root = resolve_main_repo_root(repo_root)
    main_dir = main_root / 'market-data'

    if main_dir != local_dir and _market_data_richness(main_dir) > _market_data_richness(local_dir):
        return main_dir
    return local_dir


def resolve_extra_env_files(repo_root: Path = WORKTREE_ROOT) -> list[Path]:
    """Return fallback `.env` paths from the main repo when running inside a worktree."""
    main_root = resolve_main_repo_root(repo_root)
    if main_root == repo_root:
        return []
    return [
        main_root / 'backend' / 'aliceblue' / '.env',
        main_root / '.env',
    ]
