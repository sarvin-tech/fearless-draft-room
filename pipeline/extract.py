# Reads GRID LoL feeds from a LOCAL clone and writes per-game draft + first-objective records to an ignored cache (never commit the output).
import zstandard, json, csv, sys, os
from concurrent.futures import ProcessPoolExecutor
D=sys.argv[1]; OUT=sys.argv[2]
OBJ={"player-completed-slayVoidGrub":"grubs","player-completed-slayRiftHerald":"herald","player-completed-slayBaron":"baron","player-destroyed-tower":"tower","player-killed-player":"blood"}
def proc(row):
    sid=row["series_id"]; path=os.path.join(D,row["file"])
    games={}; cur=None; firsts={}; player_team={}; sess=0; gstart={}
    try:
        with zstandard.open(path,"rt",encoding="utf-8") as f:
            for line in f:
                env=json.loads(line)
                for e in env["events"]:
                    t=e["type"]
                    if t=="grid-started-feed": sess+=1
                    ss=e.get("seriesState") or {}
                    if e.get("includesFullState"):
                        for g in ss.get("games",[]):
                            for tm in g.get("teams",[]):
                                for p in tm.get("players",[]): player_team[p["id"]]=tm["id"]
                            games[(sess,g["id"])]={"draft":[{"seq":a["sequenceNumber"],"type":a["type"],"team":a["drafter"]["id"],"champ":a["draftable"]["name"]} for a in g.get("draftActions",[])],
                               "sides":{tm["id"]:tm.get("side") for tm in g.get("teams",[])},"won":[tm["id"] for tm in g.get("teams",[]) if tm.get("won")],"started":g.get("started"),"finished":g.get("finished")}
                    gl=ss.get("games") or []
                    gid=gl[-1]["id"] if gl else None
                    if t=="series-started-game":
                        gid2=(e.get("target") or {}).get("id"); gstart[(sess,gid2)]=env["occurredAt"]
                    key=None
                    if t.startswith("player-completed-slay") and "Drake" in t or t in("player-completed-slayDragon",): key="dragon"
                    elif t in OBJ: key=OBJ[t]
                    if key and gid:
                        k=(sess,gid,key)
                        if k not in firsts:
                            pid=e["actor"]["id"]
                            firsts[k]={"team":player_team.get(pid),"at":env["occurredAt"],"detail":t.replace("player-completed-slay","")}
    except Exception as ex:
        return {"sid":sid,"error":str(ex)}
    out=[]
    for (s,gid),g in games.items():
        fo={}
        for (s2,g2,k),v in firsts.items():
            if s2==s and g2==gid: fo[k]=dict(v,start=gstart.get((s,gid)))
        out.append({"series_id":sid,"session":s,"game_id":gid,"event":row["event"],"stage":row["stage"],**g,"firsts":fo})
    return {"sid":sid,"games":out}
rows=list(csv.DictReader(open(os.path.join(D,"lol/series.csv"),encoding="utf-8")))
res=[]
with ProcessPoolExecutor(8) as ex:
    for r in ex.map(proc,rows,chunksize=4): res.append(r)
json.dump(res,open(OUT,"w"))
print(len(res), sum(1 for r in res if "error" in r))
