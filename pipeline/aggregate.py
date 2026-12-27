"""Turn the private per-game extract into AGGREGATE scouting numbers for the app.

Input : $STL_DATA_DIR/meta/*.csv and the extract written by pipeline/extract.py
Output: public/data/scouting.json  (counts and rates only, no raw events)
"""
import csv, json, os, re, sys, math
from collections import defaultdict

DATA = os.environ.get("STL_DATA_DIR", "../stl-hackathon-2026-grid-starter")
EXTRACT = sys.argv[1] if len(sys.argv) > 1 else ".cache/lol_games.json"
OUT = sys.argv[2] if len(sys.argv) > 2 else "public/data/scouting.json"
MIN_GAMES = 8

meta = {g["game_id"]: g for g in csv.DictReader(open(f"{DATA}/meta/games.csv", encoding="utf-8")) if g["title"] == "lol"}
teams_meta = {t["team_id"]: t for t in csv.DictReader(open(f"{DATA}/meta/teams.csv", encoding="utf-8")) if t["title"] == "lol"}

def year(s):
    m = re.search(r"(20\d\d)-(\d\d)-(\d\d)", s or "")
    return m.group(0) if m else ""

games = []
for s in json.load(open(EXTRACT)):
    for g in s.get("games", []):
        m = meta.get(g["game_id"])
        if not m or len(g["draft"]) != 20 or m.get("session_valid") != "True" or len(g["won"]) != 1:
            continue
        g["n"] = int(m["game_number"]); g["patch"] = m["patch"]; g["date"] = year(m["started_at"])
        games.append(g)
games.sort(key=lambda g: (g["date"], g["series_id"], g["n"]))

def phase(seq):
    return "ban1" if seq <= 6 else "pick1" if seq <= 12 else "ban2" if seq <= 16 else "pick2"

def empty_champ():
    return {"p": 0, "w": 0, "bb": 0, "ba": 0, "b1": 0, "b2": 0, "p1": 0, "g1": 0, "g2": 0, "g3": 0}

def build(window):
    T = defaultdict(lambda: {"games": 0, "wins": 0, "blue": 0, "blueWins": 0, "series": set(), "champs": defaultdict(empty_champ),
                             "firsts": defaultdict(int), "g": [0, 0, 0], "last": "", "events": set()})
    G = defaultdict(lambda: {"p": 0, "w": 0, "b": 0})
    n_games = 0
    for g in window:
        n_games += 1
        tids = list(g["sides"].keys())
        if len(tids) != 2: continue
        for tid in tids:
            opp = tids[1] if tids[0] == tid else tids[0]
            t = T[tid]; won = g["won"][0] == tid
            t["games"] += 1; t["wins"] += won; t["series"].add(g["series_id"]); t["last"] = max(t["last"], g["date"])
            t["events"].add(g["event"])
            if g["sides"][tid] == "blue": t["blue"] += 1; t["blueWins"] += won
            bucket = 0 if g["n"] == 1 else 1 if g["n"] == 2 else 2
            t["g"][bucket] += 1
            for a in g["draft"]:
                c = a["champ"]; ph = phase(a["seq"])
                if a["team"] == tid:
                    ch = t["champs"][c]
                    if a["type"] == "pick":
                        ch["p"] += 1; ch["w"] += won; ch[["g1", "g2", "g3"][bucket]] += 1
                        if ph == "pick1": ch["p1"] += 1
                    else:
                        ch["bb"] += 1; ch["b1" if ph == "ban1" else "b2"] += 1
                elif a["type"] == "ban":
                    t["champs"][c]["ba"] += 1
            for k, v in g["firsts"].items():
                if v.get("team") == tid: t["firsts"][k] += 1
        for a in g["draft"]:
            if a["type"] == "pick":
                G[a["champ"]]["p"] += 1; G[a["champ"]]["w"] += (a["team"] == g["won"][0])
            else:
                G[a["champ"]]["b"] += 1
    teams = {}
    for tid, t in T.items():
        if t["games"] < MIN_GAMES: continue
        teams[tid] = {"id": tid, "name": teams_meta.get(tid, {}).get("name", tid), "games": t["games"], "wins": t["wins"],
                      "blue": t["blue"], "blueWins": t["blueWins"], "series": len(t["series"]), "byGameNumber": t["g"],
                      "lastPlayed": t["last"], "events": sorted(t["events"]), "firsts": dict(t["firsts"]),
                      "champs": {c: v for c, v in t["champs"].items() if v["p"] or v["bb"] or v["ba"]}}
    return {"games": n_games, "teams": teams, "champions": dict(G)}

def backtest(train, test):
    """Naive draft model: sum of smoothed champion win-rate log-odds + team strength. Report accuracy only."""
    cw = defaultdict(lambda: [0, 0]); tw = defaultdict(lambda: [0, 0])
    for g in train:
        for tid in g["sides"]:
            tw[tid][0] += 1; tw[tid][1] += g["won"][0] == tid
        for a in g["draft"]:
            if a["type"] == "pick":
                cw[a["champ"]][0] += 1; cw[a["champ"]][1] += a["team"] == g["won"][0]
    lo = lambda w, n, k: math.log((w + k) / (n - w + k))
    ok = n = 0
    for g in test:
        tids = list(g["sides"])
        if len(tids) != 2: continue
        s = {}
        for tid in tids:
            s[tid] = lo(tw[tid][1], tw[tid][0], 5) + 0.2 * sum(lo(cw[a["champ"]][1], cw[a["champ"]][0], 10) for a in g["draft"] if a["type"] == "pick" and a["team"] == tid)
        pred = max(tids, key=lambda x: s[x]); ok += pred == g["won"][0]; n += 1
    return {"trainGames": len(train), "testGames": n, "accuracy": round(ok / n, 3) if n else None}

all_w = games
y2026 = [g for g in games if g["date"] >= "2026"]
y2025 = [g for g in games if g["date"] < "2026"]
out = {
    "source": "Official esports data from GRID (Sky's The Limit 2026 hackathon starter). Aggregates only.",
    "fearless": {"seriesChecked": len({g["series_id"] for g in games if g["n"] > 1}), "repeatPicks": 0},
    "windows": {"all": build(all_w), "2026": build(y2026)},
    "model": {"name": "champion + team log-odds", "backtest_2025_to_2026": backtest(y2025, y2026)},
    "range": [games[0]["date"], games[-1]["date"]],
}
# verify hard fearless: no champion picked twice in a series
seen = defaultdict(set); rep = 0
for g in games:
    for a in g["draft"]:
        if a["type"] == "pick":
            k = (g["series_id"], g["session"])
            rep += a["champ"] in seen[k]; seen[k].add(a["champ"])
out["fearless"]["repeatPicks"] = rep
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(out, open(OUT, "w"), separators=(",", ":"))
print("games", len(games), "teams(all)", len(out["windows"]["all"]["teams"]), "teams(2026)", len(out["windows"]["2026"]["teams"]), out["model"], "repeat", rep, os.path.getsize(OUT))
