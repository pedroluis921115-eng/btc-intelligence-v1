import datetime as dt
import sys
import unittest
from pathlib import Path
from unittest.mock import patch, Mock
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import update_corporate_calendar as cal

class EmptyWeekend(unittest.TestCase):
    def test_empty_weekend(self):
        r=Mock()
        r.json.return_value={"data":{"asOf":"Sat, Dec 5, 2026","headers":None,"rows":None},"message":None,"status":{"rCode":200}}
        with patch.object(cal.requests,"get",return_value=r):
            self.assertEqual(cal.get_day(dt.date(2026,12,5)),[])
            with self.assertRaises(ValueError):
                cal.get_day(dt.date(2026,12,4))
    def test_bad_status_and_missing_rows_fail(self):
        for payload in [{"data":{"headers":None,"rows":None},"status":{"rCode":500}},{"data":{},"status":{"rCode":200}}]:
            r=Mock()
            r.json.return_value=payload
            with patch.object(cal.requests,"get",return_value=r):
                with self.assertRaises(ValueError):
                    cal.get_day(dt.date(2026,12,5))
    def test_weekday_events_preserved(self):
        r=Mock()
        r.json.return_value={"data":{"rows":[{"symbol":"NVDA"}]},"status":{"rCode":200}}
        with patch.object(cal.requests,"get",return_value=r):
            self.assertEqual(cal.get_day(dt.date(2026,12,4)),[{"symbol":"NVDA"}])
if __name__=="__main__":
    unittest.main()
