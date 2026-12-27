# Fearless Draft Room

**Opponent draft scouting + a Fearless-aware draft organizer for League of Legends coaching staff.**
Built for the Cloud9 × JetBrains *Sky's The Limit* hackathon 2026, Category 2 (LoL Macro Scouting & Draft Management).

Coaches prepare a series in spreadsheets: who the opponent first-picks, what they ban, what they hide for game 3, which champions are already burned under Fearless.
Fearless Draft Room puts that in one screen:

- **Scout** – pick any team (or self-scout Cloud9 Kia): first-rotation bans, most-played champions, the *Fearless shift* (what they play in game 1 vs game 3+), what opponents ban against them, first-objective rates and side win rates. Every number carries its sample size (`12/57 games`).
- **Draft Room** – step through a Bo1/Bo3/Bo5 with the real pro order (B R B R B R · B R R B B R · R B R B · R B B R). Hard Fearless locks every champion either team picked earlier in the series. At each step it suggests bans, picks, or what the opponent is likely to do — always with the games behind it — and shows an indicative win chance for the current draft.
- **Export** – one click copies a markdown summary of the whole series for staff notes or Discord.

Live demo: https://fearless-draft-room.vercel.app

## Data

Official esports data from GRID, via the hackathon starter repository. **The raw data is licensed and is never committed here.**
`pipeline/extract.py` streams the feeds from a local clone, `pipeline/aggregate.py` writes **aggregate counts only** to `public/data/scouting.json`
(no events, no per-game records). `npm run check-data` (also in CI) fails if any data file is tracked.

What the data showed: across every multi-game series in the set, no champion was ever picked twice — LCK, LEC, LTA and LCS all play hard Fearless — so the Draft Room enforces it.

```bash
# next to this repo
git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git
cd stl-hackathon-2026-grid-starter && git sparse-checkout set lol meta && cd ..
pip install zstandard
python3 fearless-draft-room/pipeline/extract.py stl-hackathon-2026-grid-starter fearless-draft-room/.cache/lol_games.json
cd fearless-draft-room && STL_DATA_DIR=../stl-hackathon-2026-grid-starter python3 pipeline/aggregate.py .cache/lol_games.json public/data/scouting.json
```

## Run

```bash
npm ci
npm run dev        # http://localhost:3000
npm test           # vitest: draft rules, Fearless locks, scouting maths, data guard
npm run build      # static export to out/
```

## Method (short)

- **Ban targets**: (½ pick rate + ½ pick rate in this series slot) × (0.5 + smoothed win rate) × (1 + ½ first-rotation share). Win rates are shrunk toward 50% so 2/2 never beats 14/20.
- **Pick suggestions**: our smoothed win rate × comfort, with a warning when the opponent bans that champion in 25%+ of games.
- **Win chance**: team strength + champion win-rate log-odds. Trained on 2025, tested on unseen 2026 games: ~58% correct. A rough guide, labelled as such in the app.
- Limits: no roles in draft data, patches not modelled. Full notes on the in-app **Method** page.

## Stack

Next.js (App Router, static export) · TypeScript · Vitest · GitHub Actions · Vercel. Python 3 for the data pipeline.

## Legal

Fan-made project, not endorsed by Cloud9 or Riot Games. League of Legends is a trademark of Riot Games, Inc. Match data provided by GRID.
No Riot artwork or assets are used. Code: MIT (see LICENSE).
