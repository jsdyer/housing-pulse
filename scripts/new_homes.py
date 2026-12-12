"""Refresh Statistics Canada's monthly new house and land index."""
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
from urllib.request import Request, urlopen

from source import ROOT, TABLE, rows

CODE = '18100205'
API = 'https://www150.statcan.gc.ca/t1/wds/rest/getFullTableDownloadCSV/18100205/en'
SOURCE = TABLE.format(code=CODE)
INFO = 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1810020501'
TARGET = ROOT / 'web/data/new-homes.json'
FIELD = 'New housing price indexes'


def period(t):
    return f'{t // 12:04d}-{t % 12 + 1:02d}'


def parse(lines):
    head = next(lines)
    if not {'REF_DATE', 'GEO', 'VECTOR', FIELD, 'VALUE', 'STATUS', 'UOM', 'SCALAR_FACTOR'} <= set(head):
        raise ValueError('Unexpected NHPI fields')
    observations, names = {}, {}
    for line in lines:
        row = dict(zip(head, line, strict=True))
        if row[FIELD] != 'Total (house and land)':
            continue
        code, name, month = row['VECTOR'], row['GEO'], row['REF_DATE']
        if (not re.fullmatch(r'v\d+', code) or not name or names.setdefault(code, name) != name
                or not re.fullmatch(r'\d{4}-(0[1-9]|1[0-2])', month)
                or row['UOM'] != 'Index, 201612=100' or row['SCALAR_FACTOR'] != 'units'):
            raise ValueError('Unexpected NHPI name, date or units')
        t = int(month[:4])*12 + int(month[-2:]) - 1
        series = observations.setdefault(code, {})
        raw, flag = row['VALUE'], row['STATUS']
        if t in series or (raw and (not re.fullmatch(r'\d{1,4}(?:\.\d+)?', raw)
                                    or float(raw) <= 0 or flag not in ('', 'E'))):
            raise ValueError('Duplicate or unexpected NHPI observation')
        series[t] = (float(raw) if raw else None, flag)
    areas = {}
    for code, history in observations.items():
        dates = [t for t, (v, flag) in history.items() if v is not None]
        if not dates:
            continue
        first, last = min(dates), max(dates)
        areas[code] = dict(name=names[code], start=period(first),
                           values=[history.get(t, (None,))[0] for t in range(first, last+1)],
                           caution=[period(t) for t in sorted(dates) if history[t][1]=='E'])
    return areas


def release(areas, previous):
    def end(a):
        return period(int(a['start'][:4])*12 + int(a['start'][-2:]) + len(a['values']) - 2)
    required = {'v111955442', 'v111955556', 'v111955463', 'v111955499'}
    if len(areas) < 40 or not required <= areas.keys():
        raise ValueError('Incomplete Canadian markets')
    edition = max(map(end, areas.values()))
    if (edition < previous.get('edition', '') or any(end(areas[k]) != edition for k in required)
            or sum(end(a) == edition for a in areas.values()) < 36
            or sum(v is not None for a in areas.values() for v in a['values']) < 18000):
        raise ValueError('Older or incomplete Canadian history')
    return dict(edition=edition, checked_at=datetime.now(timezone.utc).isoformat(timespec='seconds'),
                source=SOURCE, table=INFO, units='Index, 201612=100', count=len(areas), areas=areas)


def refresh(target=TARGET):
    if '--source-dir' not in sys.argv:
        # Keep a known official download if the lookup service is temporarily down.
        try:
            with urlopen(Request(API, headers={'User-Agent': 'CoolCode source verification contact coolcode.ca'}), timeout=40) as response:
                info = json.load(response)
            if info.get('status') != 'SUCCESS' or info.get('object') != SOURCE:
                raise ValueError('Check Statistics Canada download location')
        except OSError:
            print('WDS unavailable, using the published Statistics Canada CSV address')
    areas = parse(rows(CODE, url=SOURCE))
    data = release(areas, json.loads(target.read_bytes()) if target.exists() else {})
    with TemporaryDirectory(dir=target.parent) as tmp:
        file = Path(tmp) / target.name
        file.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False)+'\n')
        file.replace(target)
    print('Canadian new home prices', data['edition'], data['count'], 'areas')


if __name__ == '__main__':
    refresh()
