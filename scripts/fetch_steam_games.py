#!/usr/bin/env python3
"""Fetch public Steam library playtime for the configured vanity profile."""
import json
import os
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

API_KEY = os.getenv("STEAM_API_KEY", "").strip()
VANITY_URL = os.getenv("STEAM_VANITY_URL", "nekolivevt").strip()
if not API_KEY:
    raise RuntimeError("Falta el secreto STEAM_API_KEY en GitHub Actions.")
if not VANITY_URL:
    raise RuntimeError("Falta configurar STEAM_VANITY_URL.")

def steam_get(interface, method, params):
    query = urllib.parse.urlencode(params)
    url = f"https://api.steampowered.com/{interface}/{method}/v1/?{query}"
    request = urllib.request.Request(url, headers={
        "Accept": "application/json",
        "User-Agent": "NekoliveVT-Steam-Stats/1.0",
    })
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)

resolved = steam_get("ISteamUser", "ResolveVanityURL", {
    "key": API_KEY,
    "vanityurl": VANITY_URL,
})
resolution = resolved.get("response", {})
if resolution.get("success") != 1 or not resolution.get("steamid"):
    raise RuntimeError("Steam no pudo resolver el perfil. Comprueba el nombre personalizado del perfil.")

steam_id = str(resolution["steamid"])
payload = steam_get("IPlayerService", "GetOwnedGames", {
    "key": API_KEY,
    "steamid": steam_id,
    "include_appinfo": "true",
    "include_played_free_games": "true",
    "include_family_licenses": "true",
})
response = payload.get("response", {})
if "games" not in response:
    raise RuntimeError(
        "Steam no devolvió la biblioteca. Comprueba que los detalles de juegos del perfil sean públicos."
    )

def get_header_image(appid):
    legacy_url = f"https://cdn.akamai.steamstatic.com/steam/apps/{appid}/header.jpg"
    try:
        query = urllib.parse.urlencode({"appids": str(appid), "filters": "basic"})
        request = urllib.request.Request(
            f"https://store.steampowered.com/api/appdetails?{query}",
            headers={"Accept": "application/json", "User-Agent": "NekoliveVT-Steam-Stats/1.0"},
        )
        with urllib.request.urlopen(request, timeout=20) as response:
            details = json.load(response)
        app = details.get(str(appid), {})
        image = (app.get("data") or {}).get("header_image")
        if app.get("success") and isinstance(image, str) and image.startswith("https://"):
            return image
    except Exception as error:
        print(f"No se pudo consultar la portada de Steam para {appid}: {error}")
    return legacy_url


games = []
for item in response.get("games", []):
    minutes = int(item.get("playtime_forever", 0) or 0)
    if minutes <= 0:
        continue
    appid = int(item.get("appid", 0) or 0)
    games.append({
        "appid": appid,
        "name": item.get("name") or f"App {appid}",
        "playtimeForever": minutes,
        "playtimeTwoWeeks": int(item.get("playtime_2weeks", 0) or 0),
        "familyShared": bool(item.get("family_shared", False)),
        "headerImage": get_header_image(appid) if appid else "",
        "storeUrl": f"https://store.steampowered.com/app/{appid}/" if appid else "",
    })

games.sort(key=lambda game: (-game["playtimeForever"], game["name"].casefold()))
now = datetime.now(timezone.utc)
data = {
    "fetchedAt": now.isoformat(timespec="seconds").replace("+00:00", "Z"),
    "steamId": steam_id,
    "gameCount": len(games),
    "totalPlaytimeMinutes": sum(game["playtimeForever"] for game in games),
    "games": games,
}
path = Path("data/steam-games.json")
path.parent.mkdir(parents=True, exist_ok=True)
path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Guardados {len(games)} juegos; {data['totalPlaytimeMinutes']} minutos totales.")
