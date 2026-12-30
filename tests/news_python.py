"""Offline regression tests for the Vera Weltnews index."""
import gzip
import io
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch
from tempfile import TemporaryDirectory
from urllib.request import Request

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
sys.dont_write_bytecode = True
import news  # noqa: E402

NOW = datetime(2026, 12, 30, 11, 30, tzinfo=timezone.utc)
TEST = dict(id="test", group="one", name="Test", lang="de", area="Sachsen", url="https://example.org/rss")


def rss(title="Eilenburg testet neue Busse", path="test", date="Wed, 30 Dec 2026 10:00:00 +0100"):
    return f"""<rss><channel><item><title>{title}</title><link>https://example.org/{path}</link>
    <description>Excluded text</description><pubDate>{date}</pubDate></item></channel></rss>""".encode()


class NewsTest(unittest.TestCase):
    def test_registry(self):
        for key in ("id", "url"):
            self.assertEqual(len(news.FEEDS), len({feed[key] for feed in news.FEEDS}))
        for feed in news.FEEDS:
            self.assertTrue(feed["url"].startswith("https://"))
            self.assertRegex(feed["id"], r"^[a-z0-9-]+$")
            self.assertTrue(feed["group"])
            self.assertIn(feed["area"], {"Welt", *news.PLACES})
            self.assertIn(feed.get("kind"), (None, "institution"))
            self.assertIn(feed.get("days", 7), (7, 14, 30))
        for place, (scope, lat, lon, *aliases) in news.PLACES.items():
            self.assertIn(scope, ("place", "region", "country"))
            self.assertTrue(-90 <= lat <= 90 and -180 <= lon <= 180)
            for name in (place, *aliases):
                self.assertEqual(news.NAMES[name.casefold()], place)

    def test_metadata_only(self):
        row, = news.parse(rss("&lt;b&gt;Baustelle&lt;/b&gt; in Eilenburg", "x?utm_source=rss"), TEST, NOW)
        self.assertEqual(row["title"], "Baustelle in Eilenburg")
        self.assertEqual(row["url"], "https://example.org/x")
        self.assertEqual(row["date"], "2026-12-30T09:00:00Z")
        self.assertEqual(row["scope"], "place")
        self.assertNotIn("Excluded text", str(row))

    def test_institution_is_a_registry_label_only(self):
        body = rss().replace(b"<item>", b"<item><kind>institution</kind>")
        feeds = [TEST, dict(TEST, id="city", kind="institution")]
        first, second = news.collect(feeds, NOW, lambda _: body)["sources"]
        self.assertNotIn("kind", first)
        self.assertEqual(second["kind"], "institution")
        self.assertEqual(second["area"], "Sachsen")

    def test_explicit_byline_or_title_tag_only(self):
        for credit, title, wire in (
                ("<author>x@example.org (Reuters)</author>", "Meldung", "Reuters"),
                ("<author><name>The Associated Press</name></author>", "Meldung", "AP"),
                ('<dc:creator xmlns:dc="urn:dc">Deutsche Presse-Agentur dpa, A. Person</dc:creator>',
                 "Meldung", "dpa"),
                ('<credit role="writer">AFP</credit>', "Meldung", "AFP"),
                ("", "(dpa) Neue Züge", "dpa"),
                ("", "Neue Züge (APA)", "APA")):
            body = rss(title).replace(b"<item>", b"<item>" + credit.encode())
            row, = news.parse(body, TEST, NOW)
            self.assertEqual(row.get("wire"), wire)
            self.assertNotIn("example.org (", str(row))
            self.assertNotIn("A. Person", str(row))

    def test_ambiguous_names_and_photo_credits_do_not_create_wire_origins(self):
        for credit in ('<media:credit xmlns:media="urn:media">AFP</media:credit>',
                       '<credit role="photographer">Reuters</credit>',
                       "<creator>Reuters,Bloomberg</creator>", "<author>Australian Associated Press</author>",
                       "<creator>Foto / dpa</creator>", "<author>example@reuters.com</author>",
                       "<source>AP</source>", "<description>AFP</description>"):
            body = rss("Reuters meldet Änderungen").replace(b"<item>", b"<item>" + credit.encode())
            row, = news.parse(body, TEST, NOW)
            self.assertNotIn("wire", row)

    def test_coverage_is_not_a_title_location(self):
        self.assertEqual(news.locate("Objekt in Leipzig", "Deutschland")["basis"], "mention")
        self.assertEqual(news.locate("Neue Züge", "Leipzig")["basis"], "coverage")
        self.assertEqual(news.parse(rss("Schlagzeilen"), TEST, NOW), [])

    def test_atom_and_rdf(self):
        atom = b"""<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Leipzig</title>
            <updated>2026-12-30T09:00:00Z</updated><link rel="self" href="https://example.org/self"/>
            <link rel="alternate" href="https://example.org/leipzig"/></entry></feed>"""
        rdf = b"""<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
            xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
            <item><title>Leipzig</title><link>https://example.org/leipzig</link>
            <dc:date>2026-12-30T09:00:00Z</dc:date></item></rdf:RDF>"""
        a, = news.parse(atom, TEST, NOW)
        b, = news.parse(rdf, TEST, NOW)
        self.assertEqual(a, b)
        self.assertEqual(a["url"], "https://example.org/leipzig")

    def test_no_invented_coordinates(self):
        self.assertEqual(news.locate("Krankenhaus in Schwarzenberg", "Welt")["lat"], None)
        self.assertEqual(news.locate("Von Leipzig nach Dresden", "Sachsen")["scope"], "region")
        self.assertEqual(news.locate("Neuer Fahrplan", "Leipzig")["scope"], "region")
        self.assertEqual(news.locate("Hochwasser in Sachsen-Anhalt", "Welt")["place"], "Sachsen-Anhalt")
        self.assertEqual(news.locate("Bürgerfest in Nordsachsen", "Welt")["place"], "Nordsachsen")
        self.assertEqual(news.locate("New Zealand wins", "Welt")["scope"], "country")
        self.assertEqual(news.locate("India and Japan", "Welt")["scope"], "world")
        self.assertEqual(news.locate("New York City prepares", "Welt")["place"], "New York City")
        self.assertEqual(news.locate("Flood alert in Côte d’Ivoire", "Welt")["place"], "Elfenbeinküste")
        self.assertEqual(news.locate("Earthquake in Papua New Guinea", "Welt")["place"], "Papua-Neuguinea")
        self.assertEqual(news.locate("Fires in South Sudan, Central African Republic", "Welt")["scope"], "world")
        self.assertEqual(news.locate("Georgia and Jordan disagree", "Welt")["scope"], "world")

    def test_reject_unsafe_targets(self):
        for url in ("javascript:bad()", "file:///etc/hosts", "//example.org/x", "https://example.org.evil/x",
                    "https://example.org@evil.com/x", "https://evil.com@example.org/x",
                    "https://example.org:9000/x", "https://evil.com\\@example.org/x", "https://[bad"):
            self.assertIsNone(news.article_url(url, TEST))
        with self.assertRaises(ValueError):
            news.SecureRedirect().redirect_request(Request(TEST["url"]), None, 301, "", {}, "https://bad.org")

    def test_reject_unsafe_xml(self):
        for data in (b"<!DOCTYPE test><rss/>", b"<html/>", b" " * (news.LIMIT + 1), b"<rss>\0</rss>"):
            with self.assertRaises(ValueError):
                news.parse(data, TEST, NOW)

    def test_compressed_rss_has_the_same_safety_limits(self):
        self.assertEqual(news.parse(gzip.compress(rss()), TEST, NOW), news.parse(rss(), TEST, NOW))
        for data in (b" " * (news.LIMIT + 1), b"<!DOCTYPE test><rss/>"):
            with self.assertRaises(ValueError):
                news.parse(gzip.compress(data), TEST, NOW)

    def test_filter_dates(self):
        old = rss(date="2026-12-15T09:00:00Z")
        self.assertEqual(news.parse(old, TEST, NOW), [])
        self.assertEqual(len(news.parse(old, dict(TEST, days=30), NOW)), 1)
        for date in ("", "unknown", "2026-12-30T10:00", "2027-01-01T10:00:00Z"):
            self.assertEqual(news.parse(rss(date=date), TEST, NOW), [])

    def test_feed_failures_and_duplicates(self):
        feeds = [dict(TEST, id=str(n), group="one" if n < 3 else "two") for n in range(6)]
        results = [rss(), rss(), rss(path="second"), rss(path="third"), b"<html/>", b"<rss/>"]
        with redirect_stderr(io.StringIO()):
            data = news.collect(feeds, NOW, lambda f: results[int(f["id"])])
        self.assertEqual([x["source"] for x in data["items"]], ["0", "3"])
        self.assertEqual([s["count"] for s in data["sources"]], [1, 0, 0, 1, 0, 0])
        self.assertEqual([s["status"] for s in data["sources"]][-2:], ["error", "empty"])

    def test_low_coverage_keeps_last_snapshot(self):
        with TemporaryDirectory() as d:
            output = Path(d) / "news.json"
            output.write_text("unchanged")
            with redirect_stdout(io.StringIO()), patch.object(sys, "argv", ["news.py", "--output", str(output)]), \
                    patch.object(news, "collect", return_value={"sources": [], "items": []}), \
                    self.assertRaises(SystemExit):
                news.main()
            self.assertEqual(output.read_text(), "unchanged")


if __name__ == "__main__":
    unittest.main()
