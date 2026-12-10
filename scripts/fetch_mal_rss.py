#!/usr/bin/env python3
"""Fetch the public MyAnimeList RSS feeds and keep the last good copy of each."""
import html
import json
import re
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

USERNAME = "NekoLiveVT"
OUTPUT = Path("data/mal-rss.json")
UTC = timezone.utc
FEEDS = {
    "rw": f"https://myanimelist.net/rss.php?type=rw&u={USERNAME}",
    "rwe": f"https://myanimelist.net/rss.php?type=rwe&u={USERNAME}",
    "rm": f"https://myanimelist.net/rss.php?type=rm&u={USERNAME}",
    "rrm": f"https://myanimelist.net/rss.php?type=rrm&u={USERNAME}",
}


class TextOnly(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_data(self, data):
        if data.strip():
            self.parts.append(data.strip())


def clean_text(value):
    parser = TextOnly()
    parser.feed(html.unescape(value or ""))
    return re.sub(r"\s+", " ", " ".join(parser.parts)).strip()


def local_name(tag):
    return tag.rsplit("}", 1)[-1].split(":")[-1].lower()


def child_text(node, names):
    names = {name.lower() for name in names}
    for child in list(node):
        if local_name(child.tag) in names:
            value = "".join(child.itertext()).strip()
            if value:
                return value
    return ""


def item_image(node):
    for child in node.iter():
        name = local_name(child.tag)
        if name in {"thumbnail", "content", "enclosure"}:
            url = child.attrib.get("url", "")
            if url.startswith("https://"):
                return url
    description = child_text(node, {"description", "summary", "encoded"})
    match = re.search(r"<img[^>]+src=['\\\"](https://[^'\\\" >]+)", description, re.I)
    return html.unescape(match.group(1)) if match else ""


def parse_feed(xml_text, feed_type, source_url):
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError as error:
        raise RuntimeError(f"Respuesta XML no válida: {error}") from error

    root_name = local_name(root.tag)
    channel = next((node for node in root.iter() if local_name(node.tag) == "channel"), root)
    feed_title = child_text(channel, {"title"}) or f"MyAnimeList · {feed_type}"
    nodes = [node for node in root.iter() if local_name(node.tag) in {"item", "entry"}]
    items = []
    for node in nodes[:20]:
        title = child_text(node, {"title"})
        link = child_text(node, {"link"})
        if not link:
            link_node = next((child for child in list(node) if local_name(child.tag) == "link"), None)
            if link_node is not None:
                link = link_node.attrib.get("href", "")
        if link.startswith("/"):
            link = "https://myanimelist.net" + link
        if link and not link.startswith("https://myanimelist.net/"):
            link = ""
        description = child_text(node, {"description", "summary", "content", "encoded"})
        published = child_text(node, {"pubdate", "published", "updated", "date"})
        guid = child_text(node, {"guid", "id"})
        if not title and not description:
            continue
        items.append({
            "title": clean_text(title)[:300],
            "link": link,
            "description": clean_text(description)[:700],
            "published": published,
            "guid": guid[:500],
            "image": item_image(node),
        })
    if root_name not in {"rss", "rdf", "feed"} and not nodes:
        raise RuntimeError(f"Formato RSS desconocido: {root_name}")
    return {
        "type": feed_type,
        "source": source_url,
        "title": clean_text(feed_title) or f"MyAnimeList · {feed_type}",
        "fetchedAt": datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "items": items,
        "status": "ok",
        "lastError": "",
    }


def fetch_one(feed_type, url):
    request = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (compatible; NekoliveVT-Site/1.0; +https://nekolivevt.github.io/)",
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
        "Accept-Language": "en-US,en;q=0.8",
    })
    last_error = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                if response.status != 200:
                    raise RuntimeError(f"MyAnimeList respondió HTTP {response.status}")
                body = response.read().decode("utf-8", "replace")
            return parse_feed(body, feed_type, url)
        except (urllib.error.URLError, TimeoutError, RuntimeError, ValueError) as error:
            last_error = error
            if attempt < 2:
                time.sleep(3 * (attempt + 1))
    raise RuntimeError(str(last_error))


def main():
    previous = {}
    if OUTPUT.exists():
        try:
            previous = json.loads(OUTPUT.read_text(encoding="utf-8")).get("feeds", {})
        except (OSError, ValueError):
            previous = {}

    now = datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")
    feeds = {}
    for feed_type, url in FEEDS.items():
        try:
            feeds[feed_type] = fetch_one(feed_type, url)
            print(f"RSS {feed_type}: {len(feeds[feed_type]['items'])} elementos.")
        except Exception as error:
            old = previous.get(feed_type, {})
            feeds[feed_type] = {
                **old,
                "type": feed_type,
                "source": url,
                "fetchedAt": old.get("fetchedAt", ""),
                "lastCheckedAt": now,
                "status": "error",
                "lastError": str(error)[:300],
                "items": old.get("items", []),
                "title": old.get("title") or f"MyAnimeList · {feed_type}",
            }
            print(f"RSS {feed_type}: error; se conserva la última copia válida: {error}")

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps({
        "username": USERNAME,
        "checkedAt": now,
        "feeds": feeds,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
