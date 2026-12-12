"""Read public HM Land Registry catalogue totals. Never request a proprietary file."""
from datetime import datetime, timezone
from pathlib import Path
import json
import os
import re
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener

CATALOGUE = 'https://use-land-property-data.service.gov.uk/api/v1/datasets/'
DATA = Path(__file__).resolve().parents[1]/'web/data/uk-catalogue.json'
SOURCES = ('ccod', 'ocod')


class RefuseRedirects(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def totals(name, body):
    """Publish only the complete-file edition and row count. Exclude changes."""
    data = body['result']
    if (body.get('success') is not True or data.get('name') != name or
            data.get('private') is not False or data.get('state') != 'active'):
        raise ValueError('Not public catalogue metadata')
    months = {}
    for item in data.get('resources', []):
        match = re.fullmatch(name+r'_FULL_(20\d\d)_(0[1-9]|1[0-2])\.zip', item.get('file_name',''), re.I)
        if match and re.fullmatch(r'[0-9]{1,9}',str(item.get('row_count'))):
            count = int(item['row_count'])
            if count > 0:
                months['-'.join(match.groups())] = count
    if not months:
        raise ValueError('No complete edition totals')
    return months


def read(name, key):
    if name not in SOURCES:
        raise ValueError('Unknown series')
    req = Request(CATALOGUE + name,headers={'Accept':'application/json',
                  'User-Agent':'CoolCode-HousingPulse/1.0 (+https://coolcode.ca/housing-pulse/)'})
    req.add_unredirected_header('Authorization',key)
    with build_opener(RefuseRedirects()).open(req, timeout=30) as stream:
        raw = stream.read(2_000_001)
    if len(raw) > 2_000_000:
        raise ValueError('Metadata too large')
    obj = json.loads(raw)
    try:
        return totals(name, obj)
    except (ValueError,KeyError):
        data = obj.get('result',{})
        if isinstance(data,dict):
            print(name,'active',data.get('state')=='active','public',data.get('private') is False,
                  'named', data.get('name')==name, 'files',len(data.get('resources') or []))
        raise


def main():
    key = os.environ.get('UK_LAND_REGISTRY_API_KEY','').strip()
    if not key:
        print('Registry metadata unavailable. Keeping the last edition.')
        return
    old = json.loads(DATA.read_bytes()) if DATA.exists() else {}
    complete = True
    for name in SOURCES:
        try:
            values = read(name, key)
            last = max(values)
            print(name, 'complete editions',len(values),'latest',last,'rows',values[last])
            if last < max(old.get(name,values)):
                raise ValueError('Older release')
            old.setdefault(name,{}).update(values)
        except HTTPError as err:
            print('::warning::Registry metadata',name,'HTTP',int(err.code))
            complete = False
        except Exception as err:
            print('::warning::Registry metadata',name,type(err).__name__)
            complete = False
    if complete:
        old['checked_at'] = datetime.now(timezone.utc).isoformat(timespec='seconds')
        DATA.write_text(json.dumps(old,sort_keys=True,indent=2)+'\n')


if __name__ == '__main__':
    main()
