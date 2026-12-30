import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
sys.dont_write_bytecode = True
import news  # noqa: E402

NOW = datetime(2026, 12, 30, 12, tzinfo=timezone.utc)
FEED = next(f for f in news.FEEDS if f['id'] == 'gdacs')
EQ = """<item>
<title>Earthquake in Fiji</title><link>https://www.gdacs.org/report.aspx?eventid=90</link>
<pubDate>Wed, 30 Dec 2026 10:00:00 GMT</pubDate>
<gdacs:fromdate>Mon, 28 Dec 2026 07:08:44 GMT</gdacs:fromdate>
<geo:Point><geo:lat>-17.9939</geo:lat><geo:long>-177.8961</geo:long></geo:Point>
<gdacs:eventtype>EQ</gdacs:eventtype><gdacs:country>Fiji</gdacs:country>
<gdacs:severity unit="M" value="5.6">Magnitude 5.6M, Depth:618.7km</gdacs:severity>
</item>"""


def parse(data):
    body = ('<rss xmlns:geo="http://www.w3.org/2003/01/geo/wgs84_pos#" '
            'xmlns:gdacs="http://www.gdacs.org"><channel>'+data+'</channel></rss>')
    return news.collect([FEED], NOW, lambda _: body.encode())['items']


class GDACSTest(unittest.TestCase):
    def test_event_origin_is_separate_from_publication(self):
        row, = parse(EQ)
        self.assertEqual(row['basis'], 'event')
        self.assertEqual(row['lon'], -177.8961)
        self.assertEqual(row['date'], '2026-12-30T10:00:00Z')
        self.assertEqual(row['quake'], dict(mag=5.6, depth=618.7,
                         time=int(datetime(2026, 12, 28, 7, 8, 44, tzinfo=timezone.utc).timestamp()*1000)))

    def test_missing_fields_never_default_to_a_usable_quake(self):
        for key, value in [('-17.9939','NaN'), ('-177.8961','-181'),('unit="M"', 'unit="m"'),
                           ('07:08:44', '??'), ('618.7km', '34ft'), ('>EQ<', '>WF<'), ('5.6','nan')]:
            row, = parse(EQ.replace(key,value))
            self.assertNotIn('quake',row)

    def test_distinct_hazards_with_same_title_and_type_reservation(self):
        fires = ''.join(EQ.replace('>EQ<','>WF<').replace('eventid=90','eventid='+str(i))
                        .replace('Earthquake in Fiji','Fire in Fiji') for i in range(30))
        entries = parse(fires+EQ)
        self.assertEqual(len(entries),24)
        self.assertEqual(sum(row['hazard']=='EQ' for row in entries),1)
