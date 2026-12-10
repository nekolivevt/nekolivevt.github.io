#!/usr/bin/env python3
import json, os, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path

key = os.getenv('STEAM_API_KEY', '').strip()
vanity = os.getenv('STEAM_VANITY_URL', 'nekolivevt').strip()
if not key:
    raise RuntimeError('Missing STEAM_API_KEY')

def get_json(url):
    req = urllib.request.Request(url, headers={'Accept':'application/json','User-Agent':'Mozilla/5.0 NekoliveVT'})
    with urllib.request.urlopen(req, timeout=30) as response:
        return json.load(response)

resolve_url = 'https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?' + urllib.parse.urlencode({'key':key,'vanityurl':vanity})
resolved = get_json(resolve_url).get('response', {})
if resolved.get('success') != 1 or not resolved.get('steamid'):
    raise RuntimeError('Steam vanity profile could not be resolved')
steam_id = str(resolved['steamid'])
endpoint = 'https://store.steampowered.com/wishlist/profiles/' + steam_id + '/wishlistdata/'
games = {}
for page in range(30):
    url = endpoint + '?' + urllib.parse.urlencode({'p':page,'cc':'US','l':'english'})
    payload = get_json(url)
    if not isinstance(payload, dict) or not payload:
        break
    for key_id, item in payload.items():
        if not isinstance(item, dict):
            continue
        appid = int(item.get('appid', key_id) or 0)
        if not appid:
            continue
        games[appid] = {'appid':appid,'name':item.get('name') or ('App ' + str(appid)),'headerImage':item.get('capsule') or ('https://cdn.akamai.steamstatic.com/steam/apps/' + str(appid) + '/header.jpg'),'storeUrl':'https://store.steampowered.com/app/' + str(appid) + '/','priority':int(item.get('priority',0) or 0)}
    if len(payload) < 100:
        break
ordered = sorted(games.values(), key=lambda game:(game['priority'] or 999999, game['name'].casefold()))
data = {'fetchedAt':datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z'),'gameCount':len(ordered),'games':ordered}
Path('data/steam-wishlist.json').write_text(json.dumps(data,ensure_ascii=False,indent=2) + '\n',encoding='utf-8')
print('Saved ' + str(len(ordered)) + ' wishlist games.')
