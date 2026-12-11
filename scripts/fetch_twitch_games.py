#!/usr/bin/env python3
"""Track live Twitch categories and build an approximate archive from VOD titles."""
import json, os, re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

API = "https://api.twitch.tv/helix"
LOGIN = "nekolivevt"
OUTPUT = Path("data/twitch-games.json")
ARCHIVE = Path("data/twitch-streams.json")
MAX_GAP_SECONDS = 10 * 60

def now_utc():
    return datetime.now(timezone.utc).replace(microsecond=0)

def iso(value):
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")

def parse_time(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))

def request_json(url, headers=None, data=None):
    req = Request(url, headers=headers or {}, data=data, method="POST" if data is not None else "GET")
    try:
        with urlopen(req, timeout=30) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        body = exc.read().decode("utf-8", "replace")
        raise RuntimeError(f"HTTP {exc.code} consultando Twitch: {body[:500]}") from exc
    except URLError as exc:
        raise RuntimeError(f"No se pudo conectar con Twitch: {exc}") from exc

def title_category(title):
    match = re.search(r"「([^」]+)」", title or "")
    if not match:
        return None
    name = match.group(1).strip()
    if not name or re.search(r"reaccion|reaction|stream|directo", name, re.I):
        return None
    return name

def load_data():
    if OUTPUT.exists():
        try:
            return json.loads(OUTPUT.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            raise RuntimeError("El archivo data/twitch-games.json existe pero no se pudo leer; no se sobrescribirá.")
    data = {"channel": LOGIN, "channelUrl": f"https://www.twitch.tv/{LOGIN}", "fetchedAt": None, "streams": [], "activeStreamId": None}
    if ARCHIVE.exists():
        archive = json.loads(ARCHIVE.read_text(encoding="utf-8"))
        for vod in archive.get("streams", []):
            title = vod.get("title") or "Transmisión de Twitch"
            category = title_category(title)
            totals = []
            if category:
                totals.append({"name": category, "seconds": int(vod.get("durationSeconds") or 0), "estimated": True})
            elif re.search(r"reaccion|reaction", title, re.I):
                totals.append({"name": "Just Chatting", "seconds": int(vod.get("durationSeconds") or 0), "estimated": True})
            data["streams"].append({
                "id": str(vod.get("id") or ""),
                "title": title,
                "url": vod.get("url") or "",
                "startedAt": vod.get("createdAt"),
                "endedAt": vod.get("endedAt"),
                "categoryTotals": totals,
                "estimated": True,
                "samples": []
            })
    return data

def refresh_totals(stream, now):
    samples = stream.get("samples", [])
    seconds_by_name = {}
    for index, sample in enumerate(samples):
        start = parse_time(sample["at"])
        if index + 1 < len(samples):
            end = parse_time(samples[index + 1]["at"])
        elif stream.get("endedAt"):
            end = parse_time(stream["endedAt"])
        else:
            end = now
        elapsed = max(0, min(int((end - start).total_seconds()), MAX_GAP_SECONDS))
        name = (sample.get("gameName") or "").strip()
        if name and elapsed:
            seconds_by_name[name] = seconds_by_name.get(name, 0) + elapsed
    stream["categoryTotals"] = [
        {"name": name, "seconds": seconds, "estimated": False}
        for name, seconds in sorted(seconds_by_name.items(), key=lambda item: item[1], reverse=True)
    ]
    stream["estimated"] = False

def main():
    client_id = os.environ.get("TWITCH_CLIENT_ID", "").strip()
    client_secret = os.environ.get("TWITCH_CLIENT_SECRET", "").strip()
    if not client_id or not client_secret:
        raise RuntimeError("Faltan TWITCH_CLIENT_ID o TWITCH_CLIENT_SECRET.")
    form = urlencode({"client_id": client_id, "client_secret": client_secret, "grant_type": "client_credentials"}).encode()
    token = request_json("https://id.twitch.tv/oauth2/token", {"Content-Type": "application/x-www-form-urlencoded"}, form)["access_token"]
    headers = {"Client-Id": client_id, "Authorization": f"Bearer {token}"}
    user = request_json(f"{API}/users?{urlencode({'login': LOGIN})}", headers).get("data", [])
    if not user:
        raise RuntimeError(f"No se encontró el canal {LOGIN}.")
    user_id = user[0]["id"]
    payload = request_json(f"{API}/streams?{urlencode({'user_id': user_id, 'first': 1})}", headers)
    live = payload.get("data", [])
    now = now_utc()
    now_text = iso(now)
    data = load_data()
    streams = data.setdefault("streams", [])
    active_id = data.get("activeStreamId")

    # Incorporar VODs nuevos del archivo general sin borrar el historial de categorías.
    if ARCHIVE.exists():
        archive = json.loads(ARCHIVE.read_text(encoding="utf-8"))
        known_ids = {str(item.get("id")) for item in streams}
        for vod in archive.get("streams", []):
            vod_id = str(vod.get("id") or "")
            if not vod_id or vod_id in known_ids:
                continue
            title = vod.get("title") or "Transmisión de Twitch"
            category = title_category(title)
            totals = []
            duration = int(vod.get("durationSeconds") or 0)
            if category and duration:
                totals.append({"name": category, "seconds": duration, "estimated": True})
            elif re.search(r"reaccion|reaction", title, re.I) and duration:
                totals.append({"name": "Just Chatting", "seconds": duration, "estimated": True})
            streams.append({
                "id": vod_id,
                "title": title,
                "url": vod.get("url") or f"https://www.twitch.tv/videos/{vod_id}",
                "startedAt": vod.get("createdAt"),
                "endedAt": vod.get("endedAt"),
                "categoryTotals": totals,
                "estimated": True,
                "samples": []
            })
            known_ids.add(vod_id)

    if live:
        current = live[0]
        stream_id = str(current["id"])
        if active_id and active_id != stream_id:
            old = next((item for item in streams if str(item.get("id")) == str(active_id)), None)
            if old and old.get("samples") and not old.get("endedAt"):
                old["endedAt"] = now_text
                refresh_totals(old, now)
        stream = next((item for item in streams if str(item.get("id")) == stream_id), None)
        if stream is None:
            stream = {
                "id": stream_id,
                "title": current.get("title") or "Transmisión de Twitch",
                "url": f"https://www.twitch.tv/{LOGIN}",
                "startedAt": current.get("started_at") or now_text,
                "endedAt": None,
                "categoryTotals": [],
                "estimated": False,
                "samples": []
            }
            streams.append(stream)
        stream["title"] = current.get("title") or stream.get("title")
        stream["gameName"] = current.get("game_name") or ""
        stream["url"] = f"https://www.twitch.tv/{LOGIN}"
        samples = stream.setdefault("samples", [])
        if not samples or samples[-1].get("gameName", "") != stream["gameName"] or samples[-1].get("at") != now_text:
            samples.append({"at": now_text, "gameName": stream["gameName"]})
        stream["endedAt"] = None
        refresh_totals(stream, now)
        data["activeStreamId"] = stream_id
        print(f"En directo: {stream.get('gameName') or 'categoría no especificada'}; muestras: {len(samples)}")
    else:
        if active_id:
            old = next((item for item in streams if str(item.get("id")) == str(active_id)), None)
            if old and old.get("samples") and not old.get("endedAt"):
                last_game = old["samples"][-1].get("gameName", "")
                if old["samples"][-1].get("at") != now_text:
                    old["samples"].append({"at": now_text, "gameName": last_game})
                old["endedAt"] = now_text
                refresh_totals(old, now)
            data["activeStreamId"] = None
        print("El canal está offline.")

    data["streams"] = sorted(streams, key=lambda item: item.get("startedAt") or "", reverse=True)
    data["fetchedAt"] = now_text
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Historial total: {len(data['streams'])} transmisiones.")

if __name__ == "__main__":
    main()
