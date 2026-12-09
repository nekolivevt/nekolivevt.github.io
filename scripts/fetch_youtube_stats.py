#!/usr/bin/env python3
"""Capture public statistics for NekoliveVT's four selected YouTube channels once per day."""
import json
import os
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

API_KEY = os.getenv("YOUTUBE_API_KEY", "").strip()
if not API_KEY:
    raise RuntimeError("Falta el secreto YOUTUBE_API_KEY en GitHub Actions.")

# Solo se incluyen estos cuatro canales. No se consultan ni agregan otros canales
# asociados a la cuenta de Google o al propietario.
CHANNELS = [
    {"id": "UCNksY1LyJ4ntepqUY5Xw-IQ", "name": "Nekolive Akuma", "url": "https://www.youtube.com/@nekolivevt"},
    {"id": "UC9g-XYbnYCXE0tQV_qASubA", "name": "Nekolive Black Lilith", "url": "https://www.youtube.com/@nekoliveVTBlack"},
    {"id": "UCGaDzCRN4rH_X0FVWc4FCOg", "name": "Nekolive VODs y Gameplays", "url": "https://www.youtube.com/@nekoliveVODs"},
    {"handle": "nekoliveasmr", "name": "Nekolive ASMR", "url": "https://www.youtube.com/@nekoliveasmr"},
]
DATA_PATH = Path("data/youtube-stats.json")


def fetch_channels(params):
    params = {**params, "part": "snippet,statistics", "key": API_KEY, "maxResults": 50}
    url = "https://www.googleapis.com/youtube/v3/channels?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(
        url,
        headers={"Accept": "application/json", "User-Agent": "NekoliveVT-Stats/1.0"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response).get("items", [])


# Consulta por ID los tres canales conocidos y resuelve ASMR directamente por su handle.
found = {item["id"]: item for item in fetch_channels({
    "id": ",".join(channel["id"] for channel in CHANNELS if "id" in channel)
})}
asmr_items = fetch_channels({"forHandle": "nekoliveasmr"})
if not asmr_items:
    raise RuntimeError("YouTube no encontró el canal público @nekoliveasmr.")
asmr_item = asmr_items[0]
CHANNELS[-1]["id"] = asmr_item["id"]
found[asmr_item["id"]] = asmr_item

missing = [channel["id"] for channel in CHANNELS if channel["id"] not in found]
if missing:
    raise RuntimeError("YouTube no devolvió todos los canales configurados: " + ", ".join(missing))

channels = []
for config in CHANNELS:
    item = found[config["id"]]
    stats = item.get("statistics", {})
    hidden = stats.get("hiddenSubscriberCount", False)
    channels.append({
        **config,
        "views": int(stats.get("viewCount", 0)),
        "subscribers": None if hidden else int(stats.get("subscriberCount", 0)),
        "videos": int(stats.get("videoCount", 0)),
        "hiddenSubscriberCount": bool(hidden),
    })

totals = {
    "views": sum(channel["views"] for channel in channels),
    "subscribers": sum(channel["subscribers"] or 0 for channel in channels),
    "videos": sum(channel["videos"] for channel in channels),
}
now = datetime.now(timezone.utc)
today = now.date().isoformat()
snapshot = {
    "date": today,
    "capturedAt": now.isoformat(timespec="seconds").replace("+00:00", "Z"),
    "totals": totals,
    "channels": [
        {key: channel[key] for key in ("id", "views", "subscribers", "videos")}
        for channel in channels
    ],
}

DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
if DATA_PATH.exists():
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
else:
    data = {"history": []}
history = data.get("history", [])
history = [row for row in history if row.get("date") != today]
history.append(snapshot)
history.sort(key=lambda row: row.get("date", ""))
data = {
    "updatedAt": now.isoformat(timespec="seconds").replace("+00:00", "Z"),
    "channels": channels,
    "totals": totals,
    "history": history,
}
DATA_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Guardadas estadísticas de {len(channels)} canales: {totals}")
