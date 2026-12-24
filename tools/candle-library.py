"""Local, user-supplied underlying OHLC storage. No network or derivatives archive access."""
import json, math, os, re, sqlite3, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

IST = timezone(timedelta(hours=5, minutes=30))
INTERVALS = {1, 3, 5, 10, 15, 30, 60, 120, 1440}
_REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_REPO_ROOT / 'backend' / 'aliceblue'))
from market_data_paths import resolve_market_data_dir

_MARKET_DIR = resolve_market_data_dir(_REPO_ROOT)
DEFAULT_DB = _MARKET_DIR / 'candle-library.sqlite3'


class RequestError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def require(condition, message, status=400):
    if not condition:
        raise RequestError(message, status)


def symbol_value(value):
    require(isinstance(value, str) and re.fullmatch(r'[A-Z0-9&._^-]{1,40}', value), 'Use a valid uppercase underlying symbol.')
    return value


def timestamp(value):
    require(isinstance(value, str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00(?:Z|[+-]\d{2}:\d{2})', value), 'Every timestamp must include a timezone and use minute precision: YYYY-MM-DDTHH:mm:00+05:30.')
    try:
        return datetime.fromisoformat(value.replace('Z', '+00:00')).astimezone(IST)
    except ValueError:
        raise RequestError('Invalid candle timestamp.')


def utc_text(value):
    if isinstance(value, str):
        return value
    return datetime.fromtimestamp(value, timezone.utc).isoformat().replace('+00:00', 'Z')


def numeric(value, label, positive=False):
    require(type(value) in (int, float) and math.isfinite(value) and (value > 0 if positive else value >= 0), 'Invalid ' + label + '.')
    return float(value)


def validate_import(body):
    require(isinstance(body, dict), 'Import a JSON object.')
    symbol = symbol_value(body.get('symbol'))
    source = body.get('source')
    require(isinstance(source, str) and 3 <= len(source.strip()) <= 500 and not any(ord(c) < 32 for c in source), 'Provide a readable source/provenance description (3–500 characters).')
    require(body.get('synthetic') is False, 'Only recorded, non-synthetic underlying candles may be stored.')
    interval = body.get('intervalMinutes')
    require(type(interval) is int and interval in INTERVALS, 'Supported base intervals: 1, 3, 5, 10, 15, 30, 60, 120, or 1440 minutes.')
    candles = body.get('candles')
    require(isinstance(candles, list) and 0 < len(candles) <= 50000, 'Import between 1 and 50,000 candles per batch.')
    rows, seen = [], set()
    for candle in candles:
        require(isinstance(candle, dict), 'Each candle must be an object.')
        require(candle.get('symbol', symbol) == symbol, 'Every candle must match the imported symbol.')
        require(candle.get('synthetic', False) is False, 'Synthetic candles cannot be stored.')
        at = timestamp(candle.get('timestamp'))
        minute = at.hour * 60 + at.minute
        require(at <= datetime.now(IST), 'Future/unclosed candles cannot be imported.')
        if interval == 1440:
            require(minute == 930, 'Daily timestamps must represent the 15:30 IST session close.')
        else:
            require(555 < minute <= 930 and (minute == 930 or (minute - 555) % interval == 0), 'Intraday timestamps must be aligned bar closes after 09:15 through 15:30 IST.')
        stamp = int(at.timestamp())
        require(stamp not in seen, 'Duplicate timestamp within the import batch.')
        seen.add(stamp)
        op, hi, lo, cl = [numeric(candle.get(k), k, True) for k in ('open', 'high', 'low', 'close')]
        require(lo <= min(op, cl) and hi >= max(op, cl) and lo <= hi, 'OHLC values must lie within the low/high range.')
        volume = None if candle.get('volume') is None else numeric(candle['volume'], 'volume')
        rows.append((symbol, stamp, op, hi, lo, cl, volume, source.strip()))
    return symbol, interval, source.strip(), sorted(rows, key=lambda r: r[1])


def bounds(start, end, daily):
    def parse(value, end_bound=False):
        require(isinstance(value, str), 'Select valid start and end dates/timestamps.')
        if re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
            try:
                at = datetime.fromisoformat(value).replace(tzinfo=IST)
                return at + timedelta(days=1) - timedelta(seconds=1) if end_bound else at
            except ValueError:
                raise RequestError('Invalid calendar date.')
        return timestamp(value)
    first, last = parse(start), parse(end, True)
    require(first <= last, 'Start must not follow end.')
    require(last - first < timedelta(days=366 if daily else 31), 'Load up to 31 calendar days intraday or 366 calendar days daily at a time.')
    return int(first.timestamp()), int(last.timestamp())


def database():
    filename = Path(os.environ.get('IWSM_CANDLE_DB_PATH', str(DEFAULT_DB)))
    filename.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(str(filename), timeout=10)
    db.execute('PRAGMA foreign_keys=ON')
    db.executescript('''CREATE TABLE IF NOT EXISTS series(symbol TEXT PRIMARY KEY, interval_minutes INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS candles(symbol TEXT NOT NULL REFERENCES series(symbol), timestamp INTEGER NOT NULL,
    open REAL NOT NULL, high REAL NOT NULL, low REAL NOT NULL, close REAL NOT NULL, volume REAL, source TEXT NOT NULL,
    PRIMARY KEY(symbol,timestamp));''')
    return db


def main(body):
    mode = body.get('mode')
    validated = validate_import(body.get('payload')) if mode == 'import' else None
    require(mode in ('catalog', 'import', 'load'), 'Unknown candle-library mode.')
    if mode == 'load':
        symbol = symbol_value(body.get('symbol'))
        tf = body.get('timeframe', '1')
        require(str(tf) in ('1', '3', '5', '10', '15', '30', '60', '120', '1440', 'daily', '1D'), 'Unsupported timeframe.')
        requested = 1440 if str(tf) in ('daily', '1D', '1440') else int(tf)
        first, last = bounds(body.get('start'), body.get('end'), requested == 1440)
    db = database()
    try:
        if mode == 'catalog':
            rows = db.execute('SELECT s.symbol,s.interval_minutes,MIN(c.timestamp),MAX(c.timestamp),COUNT(*) FROM series s JOIN candles c ON c.symbol=s.symbol GROUP BY s.symbol ORDER BY s.symbol').fetchall()
            result = []
            for symbol, interval, first, last, count in rows:
                sources = [r[0] for r in db.execute('SELECT DISTINCT source FROM candles WHERE symbol=? ORDER BY source', (symbol,))]
                result.append(dict(symbol=symbol, intervalMinutes=interval, start=utc_text(first), end=utc_text(last), count=count, source='; '.join(sources), sources=sources, kind='daily' if interval == 1440 else 'intraday', synthetic=False, timestampConvention='bar-close'))
            return dict(success=True, series=result)
        if mode == 'import':
            symbol, interval, source, rows = validated
            with db:
                existing = db.execute('SELECT interval_minutes FROM series WHERE symbol=?', (symbol,)).fetchone()
                require(not existing or existing[0] == interval, 'This symbol already has a different base interval; keep its original resolution.', 409)
                db.execute('INSERT OR IGNORE INTO series VALUES (?,?)', (symbol, interval))
                inserted = 0
                for row in rows:
                    old = db.execute('SELECT open,high,low,close,volume FROM candles WHERE symbol=? AND timestamp=?', row[:2]).fetchone()
                    require(old is None or old == row[2:7], 'Conflicting recorded OHLC/volume at ' + utc_text(row[1]) + '; no candles from this batch were changed.', 409)
                    if old is None:
                        db.execute('INSERT INTO candles VALUES (?,?,?,?,?,?,?,?)', row)
                        inserted += 1
            return dict(success=True, symbol=symbol, count=len(rows), inserted=inserted, source=source, intervalMinutes=interval, synthetic=False, timestampConvention='bar-close')
        existing = db.execute('SELECT interval_minutes FROM series WHERE symbol=?', (symbol,)).fetchone()
        require(existing is not None, 'No recorded underlying candles imported for this symbol.', 404)
        interval = existing[0]
        require(requested >= interval and (requested == 1440 or requested % interval == 0), 'The stored resolution cannot supply the requested finer or incompatible timeframe.')
        rows = db.execute('SELECT timestamp,open,high,low,close,volume,source FROM candles WHERE symbol=? AND timestamp>=? AND timestamp<=? ORDER BY timestamp LIMIT 50001', (symbol, first, last)).fetchall()
        require(bool(rows), 'No imported underlying candles in the requested date window.', 404)
        require(len(rows) <= 50000, 'Window exceeds 50,000 base candles; select fewer days.')
        candles = [dict(symbol=symbol, timestamp=utc_text(r[0]), open=r[1], high=r[2], low=r[3], close=r[4], volume=r[5], source=r[6], synthetic=False) for r in rows]
        sources = sorted({r[6] for r in rows})
        return dict(success=True, symbol=symbol, candles=candles, source='; '.join(sources), sources=sources, intervalMinutes=interval, requestedTimeframe=requested, kind='daily' if interval == 1440 else 'intraday', synthetic=False, timestampConvention='bar-close', requestedStart=body['start'], requestedEnd=body['end'], availableStart=candles[0]['timestamp'], availableEnd=candles[-1]['timestamp'], coverage='Imported observations only; missing bars are not filled. Base bars are returned for session-aware UI aggregation.')
    finally:
        db.close()


if __name__ == '__main__':
    try:
        body = json.loads(sys.stdin.read())
        require(isinstance(body, dict), 'Expected a JSON object.')
        result = main(body)
    except RequestError as error:
        result = dict(success=False, status=error.status, error=str(error))
    except (ValueError, TypeError):
        result = dict(success=False, status=400, error='Invalid JSON or candle request.')
    except Exception:
        result = dict(success=False, status=503, error='The local candle database is unavailable; retry shortly.')
    print(json.dumps(result, separators=(',', ':'), allow_nan=False))
