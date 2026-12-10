#!/usr/bin/env python3
"""Scrape the public MyAnimeList anime history page (no Jikan/API key)."""
import json
import re
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlparse

USERNAME = "NekoLiveVT"
HISTORY_URL = f"https://myanimelist.net/history/{USERNAME}/anime"
OUTPUT = Path("data/mal-history.json")
UTC = timezone.utc


class HistoryParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows = []
        self.row = None
        self.anchor = None
        self.profile_text = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "tr":
            self.row = {"parts": [], "links": [], "date_attrs": []}
        if self.row is not None:
            for key in ("datetime", "data-time", "data-timestamp", "data-date", "title"):
                value = attrs.get(key)
                if value:
                    self.row["date_attrs"].append(value)
            if tag == "a":
                self.anchor = {"href": attrs.get("href", ""), "title": attrs.get("title", ""), "parts": []}

    def handle_endtag(self, tag):
        if tag == "a" and self.anchor is not None:
            self.anchor["text"] = " ".join(self.anchor["parts"]).strip()
            if self.row is not None:
                self.row["links"].append(self.anchor)
            self.anchor = None
        elif tag == "tr" and self.row is not None:
            self.row["text"] = " ".join(self.row["parts"]).strip()
            if self.row["text"]:
                self.rows.append(self.row)
            self.row = None

    def handle_data(self, data):
        value = " ".join(data.split())
        if not value:
            return
        self.profile_text.append(value)
        if self.row is not None:
            self.row["parts"].append(value)
        if self.anchor is not None:
            self.anchor["parts"].append(value)


def parse_datetime(value, now):
    value = (value or "").strip()
    if not value:
        return None
    # Prefer machine-readable values supplied by the page.
    try:
        if re.fullmatch(r"\d{10,13}", value):
            number = int(value)
            return datetime.fromtimestamp(number / (1000 if number > 10**11 else 1), UTC)
        candidate = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if candidate.tzinfo is None:
            candidate = candidate.replace(tzinfo=UTC)
        return candidate.astimezone(UTC)
    except (ValueError, OverflowError):
        pass

    lower = value.lower()
    relative = re.search(r"(\d+)\s+(minute|min|hour|hr|day)s?\s+ago", lower)
    if relative:
        amount = int(relative.group(1))
        unit = relative.group(2)
        delta = timedelta(minutes=amount) if unit.startswith(("minute", "min")) else timedelta(hours=amount) if unit.startswith(("hour", "hr")) else timedelta(days=amount)
        return now - delta

    # MAL currently renders entries such as "Dec 7, 3:16 PM".
    cleaned = re.sub(r"\s+", " ", value)
    for fmt in ("%b %d, %I:%M %p", "%B %d, %I:%M %p", "%b %d %Y, %I:%M %p", "%B %d %Y, %I:%M %p"):
        try:
            parsed = datetime.strptime(cleaned, fmt)
            year = parsed.year if "%Y" in fmt else now.year
            parsed = parsed.replace(year=year, tzinfo=UTC)
            if parsed > now + timedelta(days=2):
                parsed = parsed.replace(year=year - 1)
            return parsed
        except ValueError:
            continue
    return None


def fetch_html():
    request = urllib.request.Request(
        HISTORY_URL,
        headers={
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    last_error = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                if response.status != 200:
                    raise RuntimeError(f"MyAnimeList respondió HTTP {response.status}")
                return response.read().decode("utf-8", "replace")
        except (urllib.error.URLError, TimeoutError, RuntimeError) as error:
            last_error = error
            if attempt < 2:
                time.sleep(4 * (attempt + 1))
    raise RuntimeError(f"No se pudo descargar el historial público de MAL: {last_error}")


def fetch_anime_image(anime_id):
    """Return the anime cover URL from Jikan's public metadata endpoint."""
    if not anime_id:
        return ""
    request = urllib.request.Request(
        f"https://api.jikan.moe/v4/anime/{anime_id}",
        headers={"User-Agent": "NekoliveVT-site/1.0 (public MyAnimeList history thumbnails)"},
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            payload = json.loads(response.read().decode("utf-8", "replace"))
        images = payload.get("data", {}).get("images", {})
        webp = images.get("webp", {})
        jpg = images.get("jpg", {})
        return webp.get("large_image_url") or webp.get("image_url") or jpg.get("large_image_url") or jpg.get("image_url") or ""
    except (urllib.error.URLError, TimeoutError, ValueError, json.JSONDecodeError) as error:
        print(f"No se pudo obtener la miniatura de MAL ID {anime_id}: {error}")
        return ""


def scrape_history():
    html = fetch_html()
    parser = HistoryParser()
    parser.feed(html)
    visible_text = " ".join(parser.profile_text)
    if f"{USERNAME}'s History" not in visible_text:
        raise RuntimeError("La página recibida no corresponde al historial público esperado; no se modificó el JSON.")

    now = datetime.now(UTC)
    results = []
    image_cache = {}
    for row in parser.rows:
        anime_link = next(
            (link for link in row["links"] if re.search(r"^/anime/\d+", urlparse(link["href"]).path) or re.search(r"(?:^|/)anime\.php\?id=\d+", link["href"])),
            None,
        )
        if not anime_link:
            continue

        title = anime_link["text"].strip()
        if not title:
            continue
        episode_match = re.search(r"\bep\.?\s*(\d+(?:\.\d+)?)", row["text"], re.I)
        if not episode_match:
            continue

        watched_at = None
        for candidate in row["date_attrs"]:
            watched_at = parse_datetime(candidate, now)
            if watched_at:
                break
        if not watched_at:
            # Find the timestamp fragment after the episode label.
            date_part = row["text"][episode_match.end():].strip()
            watched_at = parse_datetime(date_part, now)
        if not watched_at:
            continue

        anime_id_match = re.search(r"(?:/anime/|anime\.php\?id=)(\d+)", anime_link["href"])
        anime_id = int(anime_id_match.group(1)) if anime_id_match else None
        href = f"https://myanimelist.net/anime/{anime_id}" if anime_id else urljoin("https://myanimelist.net", anime_link["href"])
        if anime_id not in image_cache:
            image_cache[anime_id] = fetch_anime_image(anime_id)
            time.sleep(0.4)  # Stay within Jikan's public rate limit.
        image_url = image_cache[anime_id]
        results.append({
            "entry": {
                "mal_id": anime_id,
                "name": title,
                "url": href,
                "imageUrl": image_url,
            },
            "increment": 1,
            "episode": episode_match.group(1),
            "date": watched_at.isoformat(timespec="seconds").replace("+00:00", "Z"),
        })

    # A non-empty profile page with zero parsed records usually means MAL changed its markup.
    if not results:
        raise RuntimeError("MAL cargó el perfil, pero no se pudieron interpretar episodios. Se conserva el JSON anterior.")
    results.sort(key=lambda item: item["date"], reverse=True)
    return results[:10]


def main():
    entries = scrape_history()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    document = {
        "source": HISTORY_URL,
        "fetchedAt": datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "entries": entries,
    }
    OUTPUT.write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Historial sincronizado directamente desde MyAnimeList: {len(entries)} episodios.")
    for item in entries:
        print(f"- {item['entry']['name']} ep. {item['episode']} | {item['date']}")


if __name__ == "__main__":
    main()
