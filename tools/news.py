#!/usr/bin/env python3
"""Build a short-lived link index. Only the checked-in registry supplies network targets."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import gzip
import hashlib
import html
import io
import json
from pathlib import Path
import re
import sys
import unicodedata
from urllib.parse import urlsplit, urlunsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = json.loads((ROOT / "sources/feeds.json").read_text(encoding="utf-8"))
FEEDS, PLACES = REGISTRY["feeds"], REGISTRY["places"]
LIMIT = 2_000_000
PER_FEED = 24
NAMES = {n.casefold(): key for key, (_, _, _, *aliases) in PLACES.items()
         for n in (key, *aliases)}
MATCH = re.compile(r"(?<!\w)(?:" + "|".join(map(re.escape, sorted(NAMES, key=len, reverse=True))) + r")(?!\w)")
WIRES = {
    "dpa": r"dpa|DPA|Deutsche Presse-Agentur(?: dpa)?",
    "AP": r"AP|(?:The )?Associated Press",
    "AFP": r"AFP|afp|Agence France-Presse",
    "Reuters": r"Reuters|REUTERS",
    "APA": r"APA|Austria Presse Agentur",
    "ANSA": r"ANSA",
    "Bloomberg": r"Bloomberg",
}


def wire_credit(item, title):
    """Only keep an explicit, unambiguous agency tag. Never infer it from images."""
    credits = []
    for node in item:
        key = node.tag.split("}")[-1]
        if key in ("author", "creator", "byline"):
            text = node.findtext("{*}name") or node.text or ""
        elif node.tag == "credit" and node.get("role", "").lower() in ("author", "writer", "byline"):
            text = node.text or ""
        else:
            continue
        if not re.search(r"©|\b(?:photo|foto|bild|image|video|graphics?)\b", text, re.I):
            credits.append(text)
    hits = set()
    for name, pattern in WIRES.items():
        # A separate byline field, or a parenthesized agency slug at a title edge.
        # A story about Reuters, or a photographer's credit, is not a wire story.
        slug = rf"\((?:{pattern})\)"
        if (re.search(rf"^{slug}\s|\s{slug}$", title) or
                any(re.search(rf"(?:^|[,;/|(])\s*(?:{pattern})\s*(?=$|[,;/|)])", c)
                    for c in credits)):
            hits.add(name)
    return hits.pop() if len(hits) == 1 else None


def locate(title, area):
    """Report textual references, never the assumed coordinates of individual events."""
    references = {NAMES[m[0]] for m in MATCH.finditer(title.casefold())}
    for scope in ("place", "region", "country"):
        matches = {p for p in references if PLACES[p][0] == scope}
        if len(matches) == 1:
            place = matches.pop()
            _, lat, lon, *_ = PLACES[place]
            return dict(place=place, lat=lat, lon=lon, scope=scope, basis="mention")
        if matches:
            break  # Multiple cities/countries: no arbitrary single pin.
    if area == "Welt":
        return dict(place=area, lat=None, lon=None, scope="world")
    scope, lat, lon, *_ = PLACES[area]
    return dict(place=area, lat=lat, lon=lon, basis="coverage", scope="country" if scope == "country" else "region")


def utc(value):
    return value.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def publication(value):
    try:
        try:
            date = datetime.fromisoformat(value)
        except ValueError:
            date = parsedate_to_datetime(value)
        if date.tzinfo:
            return date.astimezone(timezone.utc)
    except (ValueError, OverflowError, TypeError):
        pass
    return None


def domains(feed):
    home = urlsplit(feed["url"]).hostname.removeprefix("www.")
    return feed.get("domains", [feed.get("domain", home)])


def article_url(raw, feed):
    if len(raw) > 1024 or re.search(r'[\s\\\x00-\x1f]', raw):
        return None
    try:
        url = urlsplit(raw)
        if (url.scheme not in ("https", "http") or url.username is not None
                or not url.hostname or url.port is not None or not url.path.strip("/")):
            return None
        if not any(url.hostname == d or url.hostname.endswith("." + d) for d in domains(feed)):
            return None
        if feed["id"].startswith("mdr-") and not url.path.endswith(".html"):
            return None  # Section links embedded by MDR are not individual articles.
        query = "&".join(q for q in url.query.split("&")
                         if not q.lower().startswith(("utm_", "pk_", "maca=", "at_", "cmp=")))
        return urlunsplit(("https", url.hostname, url.path, query, ""))
    except ValueError:
        return None


def hazard(item, now):
    """GDACS reference locations are not boundaries. Do not infer event time from pubDate."""
    ns = "{http://www.gdacs.org}"
    geo = "{http://www.w3.org/2003/01/geo/wgs84_pos#}"
    kind = item.findtext(ns+"eventtype")
    if kind not in {"WF", "EQ", "FL", "VO", "TC", "DR"}:
        return None
    try:
        lat = float(item.findtext(geo+"Point/"+geo+"lat"))
        lon = float(item.findtext(geo+"Point/"+geo+"long"))
    except (ValueError, TypeError):
        return None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return None
    country = " ".join((item.findtext(ns+"country") or "").split())[:100]
    result = dict(place=country or "GDACS", basis="event", scope="region",
                  lat=round(lat, 5), lon=round(lon, 5), hazard=kind)
    if kind == "EQ":
        start = publication(item.findtext(ns+"fromdate") or "")
        severity = item.find(ns+"severity")
        if (start and now-timedelta(days=7) <= start <= now+timedelta(minutes=5)
                and severity is not None and severity.get("unit") == "M"):
            depth = re.search(r"Depth:\s*(\d+(?:\.\d+)?)\s*km\b", severity.text or "")
            mag = severity.get("value", "")
            if depth and re.fullmatch(r"\d{1,2}(?:\.\d+)?", mag) and float(mag) <= 12 and float(depth[1]) <= 1000:
                result["quake"] = dict(time=int(start.timestamp()*1000), mag=float(mag), depth=float(depth[1]))
    return result


def parse(data, feed, now):
    # Some feeds (including UN Press) may return gzip even on identity requests.
    # Bound both the response and the decompressed XML before parsing.
    if len(data) <= LIMIT and data.startswith(b"\x1f\x8b"):
        with gzip.GzipFile(fileobj=io.BytesIO(data)) as compressed:
            data = compressed.read(LIMIT + 1)
    if len(data) > LIMIT or b"\0" in data or re.search(br"<!\s*(DOCTYPE|ENTITY)", data, re.I):
        raise ValueError("Unsafe or oversized XML")
    root = ET.fromstring(data)
    if root.tag.split("}")[-1] not in ("rdf", "RDF", "rss", "feed"):
        raise ValueError("Not a feed")
    articles = []
    for item in root.findall(".//{*}item") + root.findall(".//{*}entry"):
        def field(name):
            return (item.findtext("{*}" + name) or "").strip()

        date = publication(field("pubDate") or field("published") or field("date") or field("updated"))
        if not date or not now - timedelta(days=feed.get("days", 7)) <= date <= now + timedelta(minutes=5):
            continue
        link = field("link") or next((node.get("href", "") for node in item.findall("{*}link")
                                      if node.get("rel", "alternate") == "alternate"), "")
        url = article_url(link, feed)
        title = html.unescape(field("title"))
        title = re.sub(r"<[^>]*>|[\u200b-\u200f\u202a-\u202e\u2066-\u2069]", "", title)
        title = unicodedata.normalize("NFC", " ".join(title.split()))
        if not url or not 5 <= len(title) <= 300:
            continue
        # Skip evergreen navigation and undifferentiated programme links.
        if title.casefold() in {"meldungen", "schlagzeilen", "aktuelle pressemitteilungen des zdf",
                                "entdecken sie das zdf-nachrichtenstudio"}:
            continue
        key = hashlib.sha256(url.encode()).hexdigest()[:20]
        article = dict(id=key, source=feed["id"], date=utc(date), title=title, url=url,
                       **locate(title, feed["area"]))
        if feed["id"] == "gdacs":
            article.update(hazard(item, now) or {})
        if wire := wire_credit(item, title):
            article["wire"] = wire
        articles.append(article)
    return sorted(articles, key=lambda a: a["date"], reverse=True)


class SecureRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        url = urlsplit(newurl)
        if (url.scheme != "https" or url.netloc != urlsplit(req.full_url).netloc):
            raise ValueError("Redirect outside feed host")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch(feed):
    req = Request(feed["url"], headers={
        "User-Agent": "IRIS-Weltnews/1.0 (+https://github.com/AlexanderR1991/IRIS)",
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.1",
    })
    with build_opener(SecureRedirect()).open(req, timeout=14) as response:
        return response.read(LIMIT + 1)


def collect(feeds, now, download=fetch):
    def read(feed):
        try:
            return parse(download(feed), feed, now)
        except Exception as error:  # Isolation boundary: one broken provider must not hide the rest.
            print(f"{feed['id']}: {type(error).__name__}", file=sys.stderr)
            return None

    # Avoid concurrent requests against the same publisher host.
    hosts = {}
    for feed in feeds:
        hosts.setdefault(urlsplit(feed["url"]).hostname, []).append(feed)

    def read_host(group):
        return {feed["id"]: read(feed) for feed in group}

    with ThreadPoolExecutor(max_workers=10) as pool:
        results = {}
        for batch in pool.map(read_host, hosts.values()):
            results.update(batch)
    items, sources, urls, titles = [], [], set(), set()
    for feed in feeds:
        rows = results[feed["id"]]
        status = "error" if rows is None else "ok" if rows else "empty"
        source = {k: feed[k] for k in ("id", "name", "group", "lang", "url")}
        if feed.get("kind") == "institution":
            source["kind"] = "institution"
            source["area"] = feed["area"]
        count = 0
        if feed["id"] == "gdacs" and rows:
            # Keep two slots per event type before filling by publication time.
            seen = {}
            reserved, more = [], []
            for article in rows:
                category = article.get("hazard")
                seen[category] = seen.get(category, 0) + 1
                (reserved if seen[category] <= 2 else more).append(article)
            rows = reserved + more
        for article in rows or ():
            title_key = (feed["group"], article["title"].casefold())
            if article["url"] in urls or (feed["id"] != "gdacs" and title_key in titles):
                continue
            urls.add(article["url"])
            titles.add(title_key)
            items.append(article)
            count += 1
            if count == PER_FEED:
                break
        sources.append(dict(source, status=status, count=count))
    items.sort(key=lambda i: i["date"], reverse=True)
    return dict(generatedAt=utc(now), sources=sources, items=items)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    snapshot = collect(FEEDS, datetime.now(timezone.utc))
    ok = sum(s["status"] == "ok" for s in snapshot["sources"])
    print(f"{ok}/{len(FEEDS)} feeds with current links, {len(snapshot['items'])} entries")
    if 3 * ok < len(FEEDS):
        raise SystemExit("Too few working feeds, keeping previous snapshot")
    args.output.parent.mkdir(exist_ok=True, parents=True)
    tmp = args.output.with_suffix(".tmp")
    tmp.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    tmp.replace(args.output)


if __name__ == "__main__":
    main()
