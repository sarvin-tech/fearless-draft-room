# Fearless Draft Room

**Scout the opponent, plan the whole Fearless series, export it for staff. Every number shows its sample size.**

A web app for League of Legends coaching staff, built for the Cloud9 × JetBrains *Sky's The Limit* hackathon 2026, Category 2 (LoL Macro Scouting & Draft Management).

- **Live demo:** https://fearless-draft-room.vercel.app (no sign-in)
- **Demo video:** https://youtu.be/WMp-PxSixyY

[![Demo video](https://img.youtube.com/vi/WMp-PxSixyY/maxresdefault.jpg)](https://youtu.be/WMp-PxSixyY)

| Scout | Draft Room |
|---|---|
| ![Scout page: record, games by series slot, key tendencies, ban targets](docs/scout.png) | ![Draft Room mid-draft: pro draft order, suggestions, indicative win chance](docs/draft.png) |

## The problem

Under Fearless draft, series prep lives in spreadsheets: what the opponent first-picks, what they ban, what they save for game 3, and which champions are already burned. Fearless Draft Room answers the two questions a coach asks before a series, on one screen:

1. *Which pick/ban habits repeat most for this opponent?*
2. *How does their draft change in game 3, 4 and 5, when the Fearless pool shrinks?*

## Features

- **Scout** any LCK, LEC, LTA or LCS team, or self-scout Cloud9 Kia:
  - first-rotation bans, most-played champions, what opponents ban against them;
  - the **Fearless shift**: what a team plays in game 1 but stops playing in game 3+, and what it saves for late games (for example, Cloud9 Kia in 2026: K'Sante in 6/27 game 1s but 0/24 game 3+). When a team has too few late games, the app says so instead of hiding the row;
  - first grubs, dragon, herald and tower rates, and blue vs red record;
  - "ban these first" targets and a sortable champion table (picks, win rate, their bans, banned vs them);
  - 2026 season or 2025 + 2026 window; the URL keeps the team and window, so a scouting view can be bookmarked or shared.
- **Draft Room**: step through a Bo1, Bo3 or Bo5 in the real pro draft order (bans B R B R B R · picks B R R B B R · bans R B R B · picks R B B R).
  - **Hard Fearless**: every champion either team picked earlier in the series is locked.
  - At each step it suggests bans, our comfort picks (with a warning when the opponent bans that champion in 25%+ of its games), or what the opponent is likely to pick or ban. Every suggestion shows the games behind it.
  - **Indicative win chance** for the current draft, with the model's backtest shown next to it.
  - Undo, record each game's winner, jump between games, and a Fearless pool tracker. The series is saved in the browser.
  - **Copy share link**: copies a link that opens the Draft Room against the same opponent and data window.
- **Export**: one click copies a markdown summary of the whole series for staff notes or Discord.
- **Method** page: how every number is made, and its limits.

## How it uses GRID data

Official esports data from GRID, from the hackathon starter repository: LCK, LEC, LTA North/South and LCS, January 2025 to October 2026.

- `pipeline/extract.py` streams each series feed from a local clone, takes the last full `seriesState` of every game, reads its 20 `draftActions`, and records which team took first grubs, dragon, herald, tower and blood.
- Only games with a complete 20-action draft and GRID's `valid` flag count: **1,684 games** (443 in the 2026 season), 42 teams.
- `pipeline/aggregate.py` writes **aggregate counts only** to `public/data/scouting.json`: no events and no per-game records.
- **The licensed raw data is never committed.** `npm run check-data` (also in CI) fails if any raw data file is tracked, and a test checks the shipped file holds aggregates only.

What the data showed: across 552 multi-game series, no champion was ever picked twice. All four leagues play hard Fearless, so the Draft Room enforces it.

## Method (short)

- **Ban targets**: (½ pick rate + ½ pick rate in this series slot: game 1, 2 or 3+) × (0.5 + smoothed win rate) × (1 + ½ share of picks made in the first rotation). Win rates are shrunk toward 50% ((wins+3)/(picks+6)), so 2/2 never outranks 14/20. Champions picked fewer than twice are left out.
- **Pick suggestions**: our smoothed win rate × (0.3 + how often we play it), with a ban-risk warning at 25%+.
- **Win chance**: team strength (smoothed log-odds of record) + 0.2 × the sum of the picked champions' smoothed win-rate log-odds, through a logistic curve. Trained on 1,241 games from 2025 and tested on 443 unseen 2026 games: **57.6% correct**. That is a little better than a coin flip, so the app labels it a rough guide, not a prediction.
- **Limits**: the draft data has no roles, so suggestions are not role-aware; patches are not modelled (use the 2026 window for the current meta). Full notes are on the in-app **Method** page.

## Built with JetBrains WebStorm

The **Copy share link** feature in the Draft Room (`app/draft/page.tsx`, commit `6c424dc`) was written, tested, committed and pushed by the author in **WebStorm 2026.3**:

- cloned the repository through WebStorm's GitHub integration;
- ran the npm scripts (`npm ci`, `npm run dev`, `npm test`) in WebStorm's built-in terminal;
- wrote the feature in the WebStorm editor;
- ran the Vitest suite;
- committed and pushed with WebStorm's Commit tool window.

## Quick start

```bash
npm ci
npm run dev        # http://localhost:3000
npm test           # Vitest: draft order, Fearless locks, scouting maths, URL state, data guard
npm run typecheck
npm run build      # static export to out/
```

The app ships with the aggregate file, so it runs without the raw data. To rebuild the aggregates from the GRID starter data:

```bash
# next to this repo
git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git
cd stl-hackathon-2026-grid-starter && git sparse-checkout set lol meta && cd ..
pip install zstandard
python3 fearless-draft-room/pipeline/extract.py stl-hackathon-2026-grid-starter fearless-draft-room/.cache/lol_games.json
cd fearless-draft-room && STL_DATA_DIR=../stl-hackathon-2026-grid-starter python3 pipeline/aggregate.py .cache/lol_games.json public/data/scouting.json
```

## Tests and CI

21 Vitest tests cover the draft order and phases, Fearless locking across games, undo and series scoring, ban/pick scoring and small-sample smoothing, scouting insights, URL state, and the shipped-data guard. GitHub Actions runs the data guard, typecheck, tests and build on every push and pull request; Vercel deploys `main`.

## Stack

Next.js (App Router, static export) · React · TypeScript · Vitest · GitHub Actions · Vercel. Python 3 for the data pipeline.

## License and legal

Code: MIT (see [LICENSE](LICENSE)).
Fan-made project, not endorsed by Cloud9 or Riot Games. League of Legends is a trademark of Riot Games, Inc. Match data provided by GRID; only aggregates are published. No Riot artwork or assets are used.
