#!/usr/bin/env python3
import json
import os
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

api_key = os.getenv("STEAM_API_KEY", "").strip()
vanity = os.getenv("STEAM_VANITY_URL", "nekolivevt").strip()
if not api_key:
    raise RuntimeError("Missing STEAM_API_KEY")

def get_json(url, referer=None):
    headers = {
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    }
    if referer:
        headers["Referer"] = referer

    last_error = None
    for attempt in range(1, 4):
        try:
            request = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(request, timeout=30) as response:
                raw = response.read()
                status = response.status
                content_type = response.headers.get("Content-Type", "unknown")
            if not raw.strip():
                raise RuntimeError(f"Steam returned an empty response (HTTP {status}, {content_type})")
            try:
                return json.loads(raw.decode("utf-8-sig"))
            except (UnicodeDecodeError, json.JSONDecodeError) as error:
                preview = raw[:120].decode("utf-8", errors="replace")
                raise RuntimeError(f"Steam returned non-JSON data (HTTP {status}, {content_type}): {preview!r}") from error
        except Exception as error:
            last_error = error
            print(f"Consulta Steam intento {attempt}/3: {error}")
            if attempt < 3:
                time.sleep(attempt * 3)
    raise RuntimeError(f"No se pudo consultar Steam después de 3 intentos: {last_error}")

resolve_url = "https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?" + urllib.parse.urlencode({
    "key": api_key,
    "vanityurl": vanity,
})
resolved = get_json(resolve_url).get("response", {})
if resolved.get("success") != 1 or not resolved.get("steamid"):
    raise RuntimeError("Steam vanity profile could not be resolved")
steam_id = str(resolved["steamid"])

profile_url = f"https://store.steampowered.com/wishlist/id/{urllib.parse.quote(vanity)}/"
endpoint = f"https://store.steampowered.com/wishlist/profiles/{steam_id}/wishlistdata/"
games = {}

for page in range(30):
    url = endpoint + "?" + urllib.parse.urlencode({"p": page, "cc": "US", "l": "english"})
    payload = get_json(url, referer=profile_url)
    if not isinstance(payload, dict):
        raise RuntimeError(f"Unexpected wishlist response on page {page}: expected an object")
    if not payload:
        if page == 0:
            raise RuntimeError("Steam returned an empty wishlist. The endpoint may be blocking automated requests; no data file was overwritten.")
        break

    for key_id, item in payload.items():
        if not isinstance(item, dict):
            continue
        appid = int(item.get("appid", key_id) or 0)
        if not appid:
            continue
        games[appid] = {
            "appid": appid,
            "name": item.get("name") or ("App " + str(appid)),
            "headerImage": item.get("capsule") or f"https://cdn.akamai.steamstatic.com/steam/apps/{appid}/header.jpg",
            "storeUrl": f"https://store.steampowered.com/app/{appid}/",
            "priority": int(item.get("priority", 0) or 0),
        }
    if len(payload) < 100:
        break

if not games:
    raise RuntimeError("Steam returned no wishlist games; keeping the previous data file.")

ordered = sorted(games.values(), key=lambda game: (game["priority"] or 999999, game["name"].casefold()))
data = {
    "fetchedAt": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
    "gameCount": len(ordered),
    "games": ordered,
}
output = Path("data/steam-wishlist.json")
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Saved {len(ordered)} wishlist games.")
