#!/usr/bin/env python3
"""Scrape public MyAnimeList profile statistics and recent anime updates."""
import json
import re
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

USERNAME = "NekoLiveVT"
PROFILE_URL = f"https://myanimelist.net/profile/{USERNAME}"
OUTPUT = Path("data/mal-profile.json")
UTC = timezone.utc
VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}


class Node:
    def __init__(self, tag, attrs=None):
        self.tag = tag
        self.attrs = dict(attrs or [])
        self.children = []
        self.parts = []
        self.content = []

    def text(self):
        return " ".join(item.text() if isinstance(item, Node) else item for item in self.content).strip()

    def descendants(self, tag=None):
        for child in self.children:
            if tag is None or child.tag == tag:
                yield child
            yield from child.descendants(tag)

    def has_class(self, name):
        return name in self.attrs.get("class", "").split()

    def first(self, tag=None, class_name=None):
        for node in self.descendants(tag):
            if class_name is None or node.has_class(class_name):
                return node
        return None


class ProfileParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root")
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs)
        self.stack[-1].children.append(node)
        self.stack[-1].content.append(node)
        if tag not in VOID_TAGS:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        node = Node(tag, attrs)
        self.stack[-1].children.append(node)
        self.stack[-1].content.append(node)

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, 0, -1):
            if self.stack[index].tag == tag:
                del self.stack[index:]
                break

    def handle_data(self, data):
        if data and data.strip():
            self.stack[-1].parts.append(data.strip())
            self.stack[-1].content.append(data.strip())


def fetch_profile():
    request = urllib.request.Request(
        PROFILE_URL,
        headers={
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    last_error = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=35) as response:
                if response.status != 200:
                    raise RuntimeError(f"MyAnimeList respondió HTTP {response.status}")
                return response.read().decode("utf-8", "replace")
        except (urllib.error.URLError, TimeoutError, RuntimeError) as error:
            last_error = error
            if attempt < 2:
                time.sleep(4 * (attempt + 1))
    raise RuntimeError(f"No se pudo descargar el perfil público de MAL: {last_error}")


def number_after(pattern, text, cast=float):
    match = re.search(pattern, text, re.I)
    if not match:
        return None
    value = match.group(1).replace(",", "")
    try:
        return cast(value)
    except ValueError:
        return None


def parse_profile(html):
    parser = ProfileParser()
    parser.feed(html)
    root = parser.root

    profile_markers = " ".join(node.text() for node in root.descendants())
    if f"{USERNAME}" not in profile_markers or "Anime Stats" not in profile_markers:
        raise RuntimeError("La página recibida no parece ser el perfil público esperado; no se modificó el JSON.")

    stats_node = next((node for node in root.descendants("div") if node.has_class("stats") and node.has_class("anime")), None)
    updates_node = next((node for node in root.descendants("div") if node.has_class("updates") and node.has_class("anime")), None)
    if stats_node is None or updates_node is None:
        raise RuntimeError("No se encontraron los bloques de estadísticas y actualizaciones de anime en el perfil.")

    stats_text = stats_node.text()
    stats = {
        "daysWatched": number_after(r">Days:\s*</span>\s*([\d,.]+)", html),
        "meanScore": number_after(r"Mean Score:\s*</span>\s*<span[^>]*>([\d,.]+)", html),
        "totalEntries": number_after(r"Total Entries\s*([\d,]+)", stats_text, int),
        "episodesWatched": number_after(r"Episodes\s*([\d,]+)", stats_text, int),
    }

    status_list = next((node for node in stats_node.descendants("ul") if node.has_class("stats-status")), None)
    status_map = {"watching": "watching", "completed": "completed", "on_hold": "onHold", "dropped": "dropped", "plan_to_watch": "planToWatch"}
    if status_list:
        for item in status_list.descendants("li"):
            link = item.first("a")
            value = item.first("span")
            if not link or not value:
                continue
            for class_name, key in status_map.items():
                if link.has_class(class_name):
                    stats[key] = number_after(r"(\d[\d,]*)", value.text(), int)
                    break

    required = ("daysWatched", "meanScore", "totalEntries", "episodesWatched", "watching", "completed", "onHold", "dropped", "planToWatch")
    missing = [key for key in required if stats.get(key) is None]
    if missing:
        raise RuntimeError("No se pudieron leer todas las estadísticas de MAL: " + ", ".join(missing))

    updates = []
    for block in updates_node.descendants("div"):
        if not block.has_class("statistics-updates"):
            continue
        links = [link for link in block.descendants("a") if re.search(r"/anime/\d+", link.attrs.get("href", ""))]
        title_link = next((link for link in links if link.text()), links[0] if links else None)
        if not title_link:
            continue
        title = title_link.text()
        href = title_link.attrs.get("href", "")
        if href.startswith("/"):
            href = "https://myanimelist.net" + href
        image_node = block.first("img")
        image = (image_node.attrs.get("data-src") or image_node.attrs.get("src") or "") if image_node else ""
        date_node = next((node for node in block.descendants("span") if node.has_class("fl-r") and node.has_class("fn-grey2")), None)
        data_node = block.first("div", "data")
        details = data_node.text() if data_node else block.text()
        status_match = re.search(r"\b(Watching|Completed|On-Hold|Dropped|Plan to Watch)\b", details, re.I)
        progress_match = re.search(r"(\d+)\s*/\s*(\d+|\?)", details)
        score_match = re.search(r"Scored\s*(\d+(?:\.\d+)?|-)", details, re.I)
        updates.append({
            "entry": {"title": title, "url": href, "imageUrl": image},
            "progress": int(progress_match.group(1)) if progress_match else None,
            "total": int(progress_match.group(2)) if progress_match and progress_match.group(2).isdigit() else None,
            "status": status_match.group(1) if status_match else "Actualizado",
            "score": float(score_match.group(1)) if score_match and score_match.group(1) != "-" else None,
            "date": date_node.text() if date_node else "",
        })

    if not updates:
        raise RuntimeError("MAL no entregó actualizaciones recientes interpretables; se conserva el JSON anterior.")

    return stats, updates[:10]


def main():
    stats, updates = parse_profile(fetch_profile())
    document = {
        "source": PROFILE_URL,
        "fetchedAt": datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "stats": stats,
        "updates": updates,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Perfil público de MyAnimeList sincronizado directamente.")
    print("Estadísticas:", json.dumps(stats, ensure_ascii=False))
    print(f"Actualizaciones recientes: {len(updates)}")
    for item in updates:
        print(f"- {item['entry']['title']} | {item['status']} | {item['progress']}/{item['total']} | {item['date']}")


if __name__ == "__main__":
    main()
