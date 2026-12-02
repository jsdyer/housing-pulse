from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from transfers import parse


class TransfersTests(unittest.TestCase):
    def test_district_is_part_of_key_and_zero_differs_from_suppression(self):
        base = {"Municipality":"787 - Dawson Creek Rural","RegionalDistrict":"25 - Kitimat-Stikine","Year":"2025","Month":"1","tot_mkt_trans":"2","n_res_trans":"0","md_FMV":"nr"}
        second = dict(base, RegionalDistrict="29 - Stikine", n_res_trans="nr", md_FMV="90000.5")
        places = {}
        self.assertEqual(parse([base,second],2025,places), {"2025-01"})
        self.assertEqual(places["25-787"]["months"]["2025-01"],[2,0,None])
        self.assertEqual(places["29-787"]["months"]["2025-01"],[2,None,90000.5])
        with self.assertRaisesRegex(ValueError,"Conflicting"):
            parse([base],2025,places)
