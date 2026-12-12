import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import new_homes as homes

HEADER = ['REF_DATE', 'GEO', 'VECTOR', homes.FIELD, 'VALUE', 'STATUS', 'UOM', 'SCALAR_FACTOR']


def row(t, value='', flag='', kind='Total (house and land)'):
    return [t, 'Halifax', 'v111955463', kind, value, flag, 'Index, 201612=100', 'units']


class TestNewHomes(unittest.TestCase):
    def test_gaps_and_caution(self):
        result = homes.parse(iter([HEADER, row('2022-12', '100'), row('2023-01', '99', '', 'House only'),
                                   row('2023-02', '', 'x'), row('2023-03', '104.1', 'E')]))
        self.assertEqual(result['v111955463']['values'], [100, None, None, 104.1])
        self.assertEqual(result['v111955463']['caution'], ['2023-03'])

    def test_bad_release(self):
        for bad in [row('2022-12','110'), row('2022-13','110'), row('2023-01','0'), row('2023-01','99','x')]:
            with self.assertRaises(ValueError):
                homes.parse(iter([HEADER,row('2022-12','100'),bad]))
        data = json.loads((ROOT/'web/data/new-homes.json').read_bytes())
        self.assertEqual(homes.release(data['areas'], data)['edition'], data['edition'])
        with self.assertRaises(ValueError):
            homes.release(data['areas'], {'edition':'3000-01'})
        with self.assertRaises(ValueError):
            homes.release({}, {})
