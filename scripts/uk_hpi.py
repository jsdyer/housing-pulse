"""Rebuild each UK House Price Index metric from one validated release."""
import csv
from datetime import datetime, timezone
import gzip
import io
import json
from pathlib import Path
import re
import tempfile
from urllib.request import Request, urlopen

DATA = Path(__file__).resolve().parents[1]/'web/data'
REPORTS = 'https://www.gov.uk/government/collections/uk-house-price-index-reports'
FILES = 'https://publicdata.landregistry.gov.uk/market-trend-data/house-price-index-data/'
CREDIT = ('Contains HM Land Registry data © Crown copyright and database right 2020. '
          'This data is licensed under the Open Government Licence v3.0.')
FIELDS = ('AveragePrice','DetachedPrice','SemiDetachedPrice','TerracedPrice','FlatPrice',
          'FTBPrice','FOOPrice','CashPrice','MortgagePrice','NewPrice','OldPrice',
          'SalesVolume','CashSalesVolume','MortgageSalesVolume','NewSalesVolume','OldSalesVolume')


def fetch(url, limit):
    req = Request(url, headers={'User-Agent':'CoolCode-HousingPulse/1.0 (+https://coolcode.ca/housing-pulse/)'})
    with urlopen(req, timeout=90) as response:
        raw = response.read(limit+1)
    if not raw or len(raw)>limit:
        raise ValueError('Unexpected response size')
    return raw


def latest_page(text):
    paths = re.findall(r'href="(/government/statistical-data-sets/uk-house-price-index-data-downloads-([a-z]+-20\d\d))"',text)
    if not paths:
        raise ValueError('Cannot locate an official UK HPI release')
    return 'https://www.gov.uk'+max(paths,key=lambda x: datetime.strptime(x[1],'%B-%Y'))[0]


def file_url(text):
    items = re.findall('href="'+re.escape(FILES)+r'(UK-HPI-full-file-20\d\d-(?:0[1-9]|1[0-2])\.csv)[?"]',text)
    if len(set(items))!=1:
        raise ValueError('Expected one UK HPI full edition')
    return FILES+items[0]


def period(idx):
    return f'{idx//12:04d}-{idx%12+1:02d}'


def parse(text, edition):
    reader = csv.DictReader(text)
    if not {'Date','AreaCode','RegionName',*FIELDS}.issubset(reader.fieldnames or []):
        raise ValueError('UK HPI header mismatch')
    rows, names = {}, {}
    for row in reader:
        code, name, day = row['AreaCode'], row['RegionName'].strip(), row['Date']
        if (not re.fullmatch('[EWNSK][0-9]{8}',code) or not name or names.setdefault(code,name)!=name
            or not re.fullmatch(r'01/(0[1-9]|1[0-2])/(?:19|20)\d\d',day)):
            raise ValueError('Invalid UK HPI identifier or date')
        idx = int(day[6:])*12+int(day[3:5])-1
        history = rows.setdefault(code,{})
        if idx in history or period(idx) > edition:
            raise ValueError('Duplicate or future UK HPI observation')
        values = []
        for field in FIELDS:
            value = row[field]
            if value is None or (value and not re.fullmatch(r'[0-9]{1,9}',value)):
                raise ValueError(f'Unexpected {field} value')
            values.append(int(value) if value else None)
        history[idx] = values
    return names, rows


def save(raw, src, page, folder=DATA):
    edition = src[-11:-4]
    status = folder/'uk-status.json'
    previous = json.loads(status.read_text()) if status.exists() else {}
    if edition < previous.get('edition',''):
        raise ValueError('UK HPI release is older than the saved edition')
    names, rows = parse(io.StringIO(raw.decode('utf-8-sig')),edition)
    end = max(map(max, rows.values()))
    count = sum(map(len,rows.values()))
    if (len(rows)<350 or count<130000 or period(end)!=edition or
        not all(rows.get(code,{}).get(end,[None])[0] for code in
                ('K02000001','E92000001','S92000003','W92000004','N92000002','E12000007','E08000003')) or
        sum(bool(history.get(end,[None])[0]) for history in rows.values())<len(rows)*0.90):
        raise ValueError('Incomplete UK HPI publication')
    stats = dict(checked_at=datetime.now(timezone.utc).isoformat(timespec='seconds'),
                 first=period(min(map(min,rows.values()))), edition=edition, areas=len(rows),
                 observations=count, credit=CREDIT, source=src, report=page, fields={})
    with tempfile.TemporaryDirectory(dir=folder) as temp:
        stage = Path(temp)
        for i,field in enumerate(FIELDS):
            series = {}
            for code, history in sorted(rows.items(),key=lambda a:names[a[0]].casefold()):
                values = {k:v[i] for k,v in history.items() if v[i] is not None}
                if values:
                    series[code] = dict(name=names[code],start=period(min(values)),
                                        values=[values.get(k) for k in range(min(values),max(values)+1)])
            if len(series)<200:
                raise ValueError(f'Insufficient area coverage for {field}')
            stats['fields'][field] = len(series)
            doc = dict(field=field,edition=edition,source=src,credit=CREDIT,areas=series)
            payload = json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
            (stage/(field+'.json.gz')).write_bytes(gzip.compress(payload,compresslevel=6,mtime=0))
        (folder/'uk').mkdir(exist_ok=True)
        for f in stage.glob('*.json.gz'):
            f.replace(folder/'uk'/f.name)
        (stage/status.name).write_text(json.dumps(stats,indent=2,ensure_ascii=False)+'\n')
        (stage/status.name).replace(status)
    print(f'UK HPI {edition} · {count:,} area-months · {len(rows)} areas · {len(FIELDS)} fields')


def main():
    page = latest_page(fetch(REPORTS,4_000_000).decode())
    src = file_url(fetch(page,4_000_000).decode())
    save(fetch(src,90_000_000),src,page)


if __name__=='__main__':
    main()
