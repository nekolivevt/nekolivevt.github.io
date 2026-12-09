#!/usr/bin/env python3
"""Capture public statistics for NekoliveVT's four YouTube channels once per day."""
import json
import os
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

API_KEY = os.getenv("YOUTUBE_API_KEY", "").strip()
if not API_KEY:
    print("YOUTUBE_API_KEY no está configurada; se omite esta ejecución.")
    sys.exit(0)

CHANNELS = [
    {"id": "UCNksY1LyJ4ntepqUY5Xw-IQ", "name": "Nekolive Akuma", "url": "https://www.youtube.com/@nekolivevt"},
    {"id": "UC9g-XYbnYCXE0tQV_qASubA", "name": "Nekolive Black Lilith", "url": "https://www.youtube.com/@nekoliveVTBlack"},
    {"id": "UCGaDzCRN4rH_X0FVWc4FCOg", "name": "Nekolive VODs y Gameplays", "url": "https://www.youtube.com/@nekoliveVODs"},
    {"id": "UUIochNvlA8fFQqcEVkecX0g", "name": "Nekolive ASMR", "url": "https://www.youtube.com/@NekoliveASMR"},
]
DATA_PATH = Path("data/youtube-stats.json")
params = urllib.parse.urlencode({
    "part": "snippet,statistics",
    "id": ",".join(channel["id"] for channel in CHANNELS),
    "key": API_KEY,
    "maxResults": 50,
})
request = urllib.request.Request(
    "https://www.googleapis.com/youtube/v3/channels?" + params,
    headers={"Accept": "application/json", "User-Agent": "NekoliveVT-Stats/1.0"},
)
with urllib.request.urlopen(request, timeout=30) as response:
    payload = json.load(response)

found = {item["id"]: item for item in payload.get("items", [])}
missing = [channel["id"] for channel in CHANNELS if channel["id"] not in found]
if missing:
    raise RuntimeError("YouTube no devolvió todos los canales: " + ", ".join(missing))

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
