"""Download, SHA-256 verify, and extract all remaining 2021-2024 1-minute Parquet archives.

Source: Official public Google Drive dataset (NIFTY / BANKNIFTY / SENSEX 1-min options with Greeks)
Target: D:\\IWSM WEBSITE\\market-data\\ (raw/google_drive/*.zip + processed/options_1min/)
"""
from __future__ import annotations

import hashlib
import json
import sys
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend" / "aliceblue"))
from market_data_paths import resolve_market_data_dir  # noqa: E402

MARKET_DATA = resolve_market_data_dir(ROOT)
RAW_DIR = MARKET_DATA / "raw" / "google_drive"
PROC_DIR = MARKET_DATA / "processed" / "options_1min"
MANIFEST_PATH = MARKET_DATA / "manifests" / "google_drive_1min_manifest.json"
SHA_PATH = RAW_DIR / "SHA256SUMS.txt"

DRIVE_FILES: list[tuple[str, str]] = [
    ("sensex-1min-2023.zip", "14SXYlPNuLCoaP9SSpFs9I8-Xr9uAQyra"),
    ("sensex-1min-2024.zip", "1hEIRu37T_OVc-qtvx90FPtedmArg37lu"),
    ("nifty-1min-2021.zip", "1Em1C0jfx4lL71uwdZViv4rpX0wHt8v-D"),
    ("nifty-1min-2022.zip", "16A8WJc18kL3C7GlxyX2lTTpKniKT00_R"),
    ("nifty-1min-2023.zip", "1EtNbme7xVFImGiAELo5wx9z7bTnNjFTl"),
    ("banknifty-1min-2021.zip", "1QNJh6-7--INcEQxAs7-3fSmtLsTjB7Je"),
    ("banknifty-1min-2022.zip", "1uNlBtOO0fOVVFkAVd7x6UvoREaEn1rHi"),
    ("banknifty-1min-2023.zip", "1KI-lZobxshEJ3S3J-lvSwbNOjvIMoHOB"),
    ("banknifty-1min-2024.zip", "1VcFu7MYa7FmLXrsLH_kqProZW8Ujl9w-"),
]


def load_checksums() -> dict[str, str]:
    out: dict[str, str] = {}
    if SHA_PATH.is_file():
        for line in SHA_PATH.read_text(encoding="utf-8", errors="ignore").splitlines():
            parts = line.strip().split()
            if len(parts) >= 2:
                out[parts[1].strip()] = parts[0].strip().lower()
    return out


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        while chunk := fh.read(4 * 1024 * 1024):
            h.update(chunk)
    return h.hexdigest().lower()


def download_one(filename: str, file_id: str, expected_sha: str | None) -> tuple[str, Path, bool, str]:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    dest = RAW_DIR / filename
    if dest.is_file() and dest.stat().st_size > 1_000_000:
        if not expected_sha or sha256_file(dest) == expected_sha:
            print(f"[SKIP] {filename} already present & SHA-256 verified ({dest.stat().st_size / (1024*1024):.1f} MB)", flush=True)
            return filename, dest, True, "already_verified"
        print(f"[RE-DL] {filename} checksum mismatch; re-downloading...", flush=True)

    url = f"https://drive.usercontent.google.com/download?id={file_id}&export=download&confirm=t"
    tmp = dest.with_suffix(".zip.part")
    t0 = time.perf_counter()
    print(f"[START] Downloading {filename} ...", flush=True)
    with httpx.Client(timeout=httpx.Timeout(30.0, read=120.0), follow_redirects=True, headers={"User-Agent": "Mozilla/5.0"}) as client:
        with client.stream("GET", url) as r:
            r.raise_for_status()
            ctype = (r.headers.get("content-type") or "").lower()
            if "text/html" in ctype:
                body_preview = r.read()[:400].decode("utf-8", "ignore")
                raise RuntimeError(f"Drive returned HTML instead of zip for {filename}: {body_preview[:160]}")
            total = int(r.headers.get("content-length") or 0)
            written = 0
            h = hashlib.sha256()
            with tmp.open("wb") as fh:
                for chunk in r.iter_bytes(chunk_size=1024 * 1024):
                    fh.write(chunk)
                    h.update(chunk)
                    written += len(chunk)
    digest = h.hexdigest().lower()
    if expected_sha and digest != expected_sha:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(f"SHA-256 mismatch on {filename}: got {digest}, expected {expected_sha}")
    tmp.replace(dest)
    dt = time.perf_counter() - t0
    mb = written / (1024 * 1024)
    print(f"[OK] {filename}: {mb:.1f} MB in {dt:.1f}s ({mb / max(dt, 0.1):.1f} MB/s) | SHA-256 verified", flush=True)
    return filename, dest, True, digest


def extract_zip(zip_path: Path) -> int:
    PROC_DIR.mkdir(parents=True, exist_ok=True)
    extracted = 0
    with zipfile.ZipFile(zip_path, "r") as zf:
        for member in zf.infolist():
            if member.is_dir():
                continue
            rel = member.filename.replace("\\", "/").lstrip("/")
            if not rel or ".." in Path(rel).parts:
                continue
            # Extract options/, futures/, spot/ parquet partitions & docs without clobbering newer files
            if not (rel.startswith("options/") or rel.startswith("futures/") or rel.startswith("spot/")):
                continue
            target = PROC_DIR / rel
            if target.is_file() and target.stat().st_size == member.file_size:
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(member, "r") as src, target.open("wb") as dst:
                while buf := src.read(4 * 1024 * 1024):
                    dst.write(buf)
            extracted += 1
    print(f"[EXTRACT] {zip_path.name}: extracted {extracted} new parquet file(s)", flush=True)
    return extracted


def main() -> int:
    checksums = load_checksums()
    print(f"Market data dir: {MARKET_DATA}", flush=True)
    print(f"Loaded {len(checksums)} official SHA-256 checksums.", flush=True)

    # Download with 3 parallel workers (gentle on Google Drive while saturating link)
    failures: list[tuple[str, str]] = []
    downloaded_paths: list[Path] = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        futs = {
            pool.submit(download_one, fname, fid, checksums.get(fname)): fname
            for fname, fid in DRIVE_FILES
        }
        for fut in as_completed(futs):
            fname = futs[fut]
            try:
                _, dest, _, _ = fut.result()
                downloaded_paths.append(dest)
            except Exception as exc:
                print(f"[FAIL] {fname}: {exc}", flush=True)
                failures.append((fname, str(exc)))

    total_extracted = 0
    for zp in sorted(downloaded_paths, key=lambda p: p.name):
        try:
            total_extracted += extract_zip(zp)
        except Exception as exc:
            print(f"[EXTRACT FAIL] {zp.name}: {exc}", flush=True)
            failures.append((zp.name, str(exc)))

    # Summarize installed coverage
    opt_root = PROC_DIR / "options"
    for ud in sorted(opt_root.glob("underlying=*")):
        months = sorted(f"{p.parent.parent.name.split('=')[1]}-{p.parent.name.split('=')[1]}" for p in ud.rglob("part.parquet"))
        print(f"  Installed {ud.name}: {len(months)} months ({months[0]} .. {months[-1]})", flush=True)

    print(f"Done. Extracted {total_extracted} new parquet files. Failures: {len(failures)}", flush=True)
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
