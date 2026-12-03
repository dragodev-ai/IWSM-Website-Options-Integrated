"""Bounded on-demand sync of public daily derivative reports. No minute bars inferred."""
import csv, hashlib, io, json, os, sqlite3, time, urllib.error, urllib.request, zipfile
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

IST = timezone(timedelta(hours=5, minutes=30))


def archive_url(day):
    if day >= date(2024, 7, 8):
        return f'https://nsearchives.nseindia.com/content/fo/BhavCopy_NSE_FO_0_0_0_{day:%Y%m%d}_F_0000.csv.zip'
    month = day.strftime('%b').upper()
    return f'https://nsearchives.nseindia.com/content/historical/DERIVATIVES/{day:%Y}/{month}/fo{day:%d}{month}{day:%Y}bhav.csv.zip'


ALLOWED_ARCHIVE_PREFIXES = ('https://nsearchives.nseindia.com/', 'https://nsearchives.nseindia.in/')


class ArchiveOnly(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not newurl.startswith(ALLOWED_ARCHIVE_PREFIXES):
            raise ValueError('Unrecognized archive redirect')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def validate(payload, day):
    if len(payload) > 12 * 1024 * 1024:
        raise ValueError('Oversized report')
    symbols = {}
    count = 0
    with zipfile.ZipFile(io.BytesIO(payload)) as z:
        files = [x for x in z.infolist() if not x.is_dir()]
        if len(files) != 1 or not files[0].filename.lower().endswith('.csv') or files[0].file_size > 220 * 1024 * 1024 or files[0].flag_bits & 1:
            raise ValueError('Unexpected report structure')
        with z.open(files[0]) as f:
            reader = csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))
            modern = 'TradDt' in (reader.fieldnames or [])
            needed = {'TckrSymb', 'ClsPric', 'OpnIntrst'} if modern else {'SYMBOL', 'CLOSE', 'OPEN_INT'}
            if not needed.issubset(reader.fieldnames or []):
                raise ValueError('Unknown report columns')
            for row in reader:
                stamp = date.fromisoformat(row['TradDt']) if modern else datetime.strptime(row['TIMESTAMP'], '%d-%b-%Y').date()
                if stamp != day:
                    raise ValueError('Report date mismatch')
                sym = row['TckrSymb'] if modern else row['SYMBOL']
                if not sym:
                    raise ValueError('Missing symbol')
                symbols[sym] = symbols.get(sym, 0) + 1
                count += 1
    if not count:
        raise ValueError('Empty report')
    return dict(rows=count, symbols=symbols, sha256=hashlib.sha256(payload).hexdigest(), bytes=len(payload), format='UDiFF' if modern else 'legacy')


def sync_window(root, start, end, opener=None, now=None):
    first, last = date.fromisoformat(start), date.fromisoformat(end)
    today = (now or datetime.now(IST)).date()
    if first > last or (last - first).days > 30 or first < date(2000, 1, 1):
        raise ValueError('Choose up to 31 calendar days from 2000 onward')
    root = Path(root)
    root.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(root / 'archive.sqlite3', timeout=15)
    db.execute('CREATE TABLE IF NOT EXISTS archive (date TEXT PRIMARY KEY,status TEXT NOT NULL,details TEXT NOT NULL)')
    fetch = opener or urllib.request.build_opener(ArchiveOnly()).open
    results = []
    day = first
    try:
        while day <= min(last, today):
            old = db.execute('SELECT details FROM archive WHERE date=?', (str(day),)).fetchone()
            old = json.loads(old[0]) if old else None
            if old and old['status'] == 'downloaded' and (root / old['path']).is_file():
                day += timedelta(days=1)
                continue
            if old and old['status'] == 'unavailable' and day < today - timedelta(days=7):
                day += timedelta(days=1)
                continue
            if old and old.get('checkedAt', 0) > time.time() - 21600:
                if old['status'] == 'failed':
                    results.append(old)
                day += timedelta(days=1)
                continue
            url = archive_url(day)
            record = dict(date=str(day), url=url, checkedAt=time.time())
            try:
                req = urllib.request.Request(url, headers={'User-Agent': 'IWSM-Historical-Research/1.0', 'Accept': 'application/zip'})
                with fetch(req, timeout=6) as response:
                    if not response.geturl().startswith(ALLOWED_ARCHIVE_PREFIXES):
                        raise ValueError('Unexpected redirect')
                    payload = response.read(12 * 1024 * 1024 + 1)
                info = validate(payload, day)
                file = root / 'raw' / str(day.year) / (str(day) + '.csv.zip')
                file.parent.mkdir(parents=True, exist_ok=True)
                tmp = file.with_suffix('.sync-part')
                tmp.write_bytes(payload)
                os.replace(tmp, file)
                record.update(status='downloaded', path=file.relative_to(root).as_posix(), **info)
            except urllib.error.HTTPError as e:
                record.update(status='unavailable' if e.code == 404 else 'failed', error='HTTP ' + str(e.code))
                e.close()
            except Exception as e:
                record.update(status='failed', error=type(e).__name__ + ': ' + str(e)[:160])
            db.execute('INSERT OR REPLACE INTO archive VALUES (?,?,?)', (str(day), record['status'], json.dumps(record)))
            db.commit()
            results.append(record)
            if record.get('error') in ['HTTP 401', 'HTTP 403', 'HTTP 429']:
                break
            day += timedelta(days=1)
    finally:
        db.close()
    return dict(
        downloaded=sum(r['status'] == 'downloaded' for r in results),
        unavailable=sum(r['status'] == 'unavailable' for r in results),
        failures=[dict(date=r['date'], error=r['error']) for r in results if r['status'] == 'failed'],
    )
