#!/usr/bin/env python3
"""Sync Twitch archive VODs into a durable calendar JSON file."""
import json, os, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

API="https://api.twitch.tv/helix"
LOGIN="nekolivevt"
OUTPUT=Path("data/twitch-streams.json")

def request_json(url, headers=None, data=None):
    req=Request(url,headers=headers or {},data=data,method="POST" if data is not None else "GET")
    try:
        with urlopen(req,timeout=30) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        body=exc.read().decode("utf-8","replace")
        raise RuntimeError(f"HTTP {exc.code} consultando Twitch: {body[:500]}") from exc
    except URLError as exc:
        raise RuntimeError(f"No se pudo conectar con Twitch: {exc}") from exc

def parse_duration(value):
    return sum(int(n)*{"h":3600,"m":60,"s":1}[u] for n,u in re.findall(r"(\d+)([hms])",value or ""))

def main():
    client_id=os.environ.get("TWITCH_CLIENT_ID","").strip()
    client_secret=os.environ.get("TWITCH_CLIENT_SECRET","").strip()
    if not client_id or not client_secret:
        raise RuntimeError("Faltan los secretos TWITCH_CLIENT_ID o TWITCH_CLIENT_SECRET.")
    form=urlencode({"client_id":client_id,"client_secret":client_secret,"grant_type":"client_credentials"}).encode()
    token=request_json("https://id.twitch.tv/oauth2/token",{"Content-Type":"application/x-www-form-urlencoded"},form)["access_token"]
    headers={"Client-Id":client_id,"Authorization":f"Bearer {token}"}
    user=request_json(f"{API}/users?{urlencode({'login':LOGIN})}",headers).get("data",[])
    if not user: raise RuntimeError(f"No se encontró el canal {LOGIN}.")
    user_id=user[0]["id"]
    found=[]; cursor=None
    while True:
        params={"user_id":user_id,"type":"archive","first":100,"sort":"time"}
        if cursor: params["after"]=cursor
        payload=request_json(f"{API}/videos?{urlencode(params)}",headers)
        for video in payload.get("data",[]):
            seconds=parse_duration(video.get("duration",""))
            if not seconds or not video.get("created_at"): continue
            created=datetime.fromisoformat(video["created_at"].replace("Z","+00:00"))
            ended=created+timedelta(seconds=seconds)
            found.append({"id":str(video["id"]),"title":video.get("title") or "Transmisión de Twitch","url":video.get("url") or f"https://www.twitch.tv/videos/{video['id']}","createdAt":created.astimezone(timezone.utc).isoformat().replace("+00:00","Z"),"endedAt":ended.astimezone(timezone.utc).isoformat().replace("+00:00","Z"),"durationSeconds":seconds,"gameName":video.get("game_name") or "","viewCount":int(video.get("view_count") or 0)})
        cursor=payload.get("pagination",{}).get("cursor")
        if not cursor: break
    OUTPUT.parent.mkdir(parents=True,exist_ok=True)
    previous={"streams":[]}
    if OUTPUT.exists():
        try: previous=json.loads(OUTPUT.read_text(encoding="utf-8"))
        except (json.JSONDecodeError,OSError): print("Aviso: JSON anterior ilegible; se reconstruirá con VOD disponibles.",file=sys.stderr)
    merged={str(x["id"]):x for x in previous.get("streams",[]) if x.get("id")}
    for item in found: merged[item["id"]]=item
    streams=sorted(merged.values(),key=lambda x:x.get("createdAt",""),reverse=True)
    result={"channel":LOGIN,"channelUrl":f"https://www.twitch.tv/{LOGIN}","fetchedAt":datetime.now(timezone.utc).isoformat().replace("+00:00","Z"),"streams":streams}
    OUTPUT.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(f"VOD disponibles ahora: {len(found)}; registros acumulados: {len(streams)}")

if __name__=="__main__": main()
