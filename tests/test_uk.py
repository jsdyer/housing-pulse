from pathlib import Path
import csv, gzip, io, json, sys, unittest
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
import uk_hpi as hpi
import uk_registry as registry


class UKTests(unittest.TestCase):
    def test_discovery(self):
        prefix='/government/statistical-data-sets/uk-house-price-index-data-downloads-'
        text=' '.join('href="'+prefix+k+'"' for k in ['january-2027','november-2026'])
        self.assertTrue(hpi.latest_page(text).endswith('january-2027'))
        url=hpi.FILES+'UK-HPI-full-file-2027-01.csv'
        self.assertEqual(hpi.file_url('href="'+url+'?utm=1"'),url)
        with self.assertRaises(ValueError):
            hpi.file_url('href="https://another.example/UK-HPI-full-file-2027-01.csv"')

    def test_areas(self):
        out=io.StringIO()
        writer=csv.writer(out)
        writer.writerow(['AreaCode','RegionName','Date',*hpi.FIELDS])
        row=['S12000049','City of Glasgow','01/03/2009',12]+['']*(len(hpi.FIELDS)-1)
        writer.writerow(row)
        names,data=hpi.parse(io.StringIO(out.getvalue()),'2010-01')
        self.assertEqual(names[row[0]],row[1])
        self.assertEqual(next(iter(data[row[0]].values()))[:2],[12,None])
        with self.assertRaises(ValueError):
            hpi.parse(io.StringIO(out.getvalue()),'2008-01')
        writer.writerow(row)
        with self.assertRaises(ValueError):
            hpi.parse(io.StringIO(out.getvalue()),'2010-01')

    def test_saved_uk_price_edition(self):
        root=ROOT/'web/data'
        status=json.loads((root/'uk-status.json').read_text())
        seen=json.loads(gzip.decompress((root/'uk/AveragePrice.json.gz').read_bytes()))
        self.assertEqual(seen['edition'],status['edition'])
        self.assertEqual(len(seen['areas']),status['areas'])
        self.assertGreater(status['areas'],350)
        for code in ['K02000001','E12000007','N09000003','S12000036','W06000015']:
            self.assertGreater(seen['areas'][code]['values'][-1],0)

    def test_keep_only_complete_public_totals(self):
        body={'success':True,'result':{'name':'ccod','private':False,'state':'active','resources':[
          {'file_name':'CCOD_COU_2026_10.zip','row_count':20},
          {'file_name':'CCOD_FULL_2026_10.zip','row_count':120,'url':'never public'},
          {'file_name':'OCOD_FULL_2026_10.zip','row_count':98}]}}
        self.assertEqual(registry.totals('ccod',body),{'2026-10':120})
        body['result']['private']=True
        with self.assertRaises(ValueError):
            registry.totals('ccod',body)

    def test_no_redirect_or_credential_in_url(self):
        self.assertIsNone(registry.RefuseRedirects().redirect_request(None))
        with patch('uk_registry.build_opener') as opener:
            opener.return_value.open.side_effect=OSError
            with self.assertRaises(OSError):
                registry.read('ccod','fake-key')
            req=opener.return_value.open.call_args.args[0]
            self.assertEqual(req.full_url,registry.CATALOGUE+'ccod')
            self.assertEqual(req.unredirected_hdrs['Authorization'],'fake-key')
            self.assertNotIn('Authorization',req.headers)
