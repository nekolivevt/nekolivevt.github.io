#!/usr/bin/env python3
"""Publish the current public live state for Twitch and Nekolive Akuma on YouTube."""
import html
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

TWITCH_API = "https://api.twitch.tv/helix"
TWITCH_LOGIN = "nekolivevt"
YOUTUBE_LIVE_URL = "https://www.youtube.com/@nekolivevt/live"
OUTPUT = Path("data/live-status.json")


def get_json(url, headers=None, data=None):
    request = Request(url, headers=headers or {}, data=data,
                      method="POST" if data is not None else "GET")
    with urlopen(request, timeout=25) as response:
        return json.loads(response.read().decode("utf-8"))


def twitch_status():
    client_id = os.getenv("TWITCH_CLIENT_ID", "").strip()
    client_secret = os.getenv("TWITCH_CLIENT_SECRET", "").strip()
    if not client_id or not client_secret:
        raise RuntimeError("Faltan TWITCH_CLIENT_ID o TWITCH_CLIENT_SECRET.")
    form = urlencode({
        "client_id": client_id,
        "client_secret": client_secret,
        "grant_type": "client_credentials",
    }).encode()
    token = get_json(
        "https://id.twitch.tv/oauth2/token",
        {"Content-Type": "application/x-www-form-urlencoded"}, form
    )["access_token"]
    headers = {"Client-Id": client_id, "Authorization": f"Bearer {token}"}
    payload = get_json(
        f"{TWITCH_API}/streams?{urlencode({'user_login': TWITCH_LOGIN})}",
        headers
    )
    streams = payload.get("data", [])
    if not streams:
        return {"isLive": False, "url": f"https://www.twitch.tv/{TWITCH_LOGIN}"}
    stream = streams[0]
    return {
        "isLive": True,
        "title": stream.get("title") or "Directo en Twitch",
        "game": stream.get("game_name") or "",
        "startedAt": stream.get("started_at"),
        "url": f"https://www.twitch.tv/{TWITCH_LOGIN}",
    }


def youtube_status():
    request = Request(
        YOUTUBE_LIVE_URL,
        headers={
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/125 Safari/537.36",
            "Accept-Language": "es-MX,es;q=0.9,en;q=0.8",
        },
    )
    with urlopen(request, timeout=30) as response:
        page = response.read().decode("utf-8", "replace")
        final_url = response.geturl()

    live_markers = (
        re.search(r'"isLiveNow"\s*:\s*true', page, re.IGNORECASE)
        or re.search(r'"isLiveBroadcast"\s*:\s*"True"', page, re.IGNORECASE)
        or re.search(r'"isLiveBroadcast"\s*:\s*true', page, re.IGNORECASE)
    )
    video_match = re.search(r'(?:watch\?v=|/live/)([A-Za-z0-9_-]{11})', final_url)
    if not video_match:
        video_match = re.search(r'"videoId"\s*:\s*"([A-Za-z0-9_-]{11})"', page)
    if not live_markers or not video_match:
        return {"isLive": False, "url": YOUTUBE_LIVE_URL}

    title_match = re.search(
        r'<meta\s+property=["\']og:title["\']\s+content=["\']([^"\']*)',
        page, re.IGNORECASE
    )
    title = html.unescape(title_match.group(1)) if title_match else "Directo en Nekolive Akuma"
    video_id = video_match.group(1)
    return {
        "isLive": True,
        "title": title,
        "url": f"https://www.youtube.com/watch?v={video_id}",
        "videoId": video_id,
    }


def main():
    # Si una plataforma falla al consultarse, se aborta sin publicar falsamente un estado offline.
    twitch = twitch_status()
    youtube = youtube_status()
    now_dt = datetime.now(timezone.utc)
    previous = {}
    if OUTPUT.exists():
        try:
            previous = json.loads(OUTPUT.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            previous = {}
    same_state = previous.get("twitch") == twitch and previous.get("youtube") == youtube
    previous_stamp = previous.get("fetchedAt")
    try:
        previous_dt = datetime.fromisoformat(previous_stamp.replace("Z", "+00:00"))
    except (AttributeError, ValueError):
        previous_dt = None

    # En estado offline no hace falta publicar commits repetidos. Mientras haya
    # directo, renovamos la marca cada 10 minutos para mantener fresco el widget.
    any_live = twitch["isLive"] or youtube["isLive"]
    refresh_due = previous_dt is None or (now_dt - previous_dt).total_seconds() >= 600
    if same_state and (not any_live or not refresh_due):
        print("El estado no cambió; se conserva el último archivo publicado.")
        return

    now = now_dt.isoformat(timespec="seconds").replace("+00:00", "Z")
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps({
        "fetchedAt": now,
        "twitch": twitch,
        "youtube": youtube,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Estado actualizado: Twitch=%s, YouTube=%s" % (
        "EN VIVO" if twitch["isLive"] else "offline",
        "EN VIVO" if youtube["isLive"] else "offline",
    ))


if __name__ == "__main__":
    main()
