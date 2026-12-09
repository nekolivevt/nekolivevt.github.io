#!/usr/bin/env python3
"""Fetch the public MyAnimeList anime history and save the latest ten entries."""
import json
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

USERNAME = "NekoLiveVT"
API_URL = f"https://api.jikan.moe/v4/users/{USERNAME}/history?type=anime"
OUTPUT = Path("data/mal-history.json")


def fetch_history():
    request = urllib.request.Request(
        API_URL,
        headers={
            "Accept": "application/json",
            "User-Agent": "NekoliveVT-Website/1.0 (public MAL history sync)",
        },
    )
    last_error = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                if response.status != 200:
                    raise RuntimeError(f"Jikan respondió HTTP {response.status}")
                payload = json.loads(response.read().decode("utf-8"))
            entries = payload.get("data")
            if not isinstance(entries, list):
                raise RuntimeError("La respuesta de Jikan no contiene una lista 'data'.")
            normalized = []
            for item in entries:
                if not isinstance(item, dict):
                    continue
                entry = item.get("entry") or {}
                date = item.get("date")
                if not isinstance(entry, dict) or not date:
                    continue
                normalized.append({
                    "entry": {
                        "mal_id": entry.get("mal_id"),
                        "name": entry.get("name") or entry.get("title") or "Anime",
                        "url": entry.get("url"),
                    },
                    "increment": item.get("increment", 0),
                    "date": date,
                })
            normalized.sort(key=lambda row: row["date"], reverse=True)
            return normalized[:10]
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, RuntimeError) as error:
            last_error = error
            if attempt < 3:
                time.sleep(5 * (attempt + 1))
    raise RuntimeError(f"No se pudo obtener el historial público de MAL: {last_error}")


def main():
    entries = fetch_history()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    document = {
        "fetchedAt": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "entries": entries,
    }
    OUTPUT.write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Historial sincronizado: {len(entries)} registros guardados en {OUTPUT}.")


if __name__ == "__main__":
    main()
