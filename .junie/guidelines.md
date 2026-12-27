# Project guidelines for Junie

- Stack: Next.js App Router (static export), TypeScript strict, Vitest. Python 3 for `pipeline/`.
- Pure logic lives in `lib/` (`draft.ts` = draft order + Fearless rules, `scout.ts` = scouting maths). UI in `app/` and `components/`.
- Every new rule or metric needs a Vitest test in `tests/`. Run `npm test` and `npm run typecheck` before finishing.
- NEVER read GRID data into the repo or commit it. Raw data lives in `../stl-hackathon-2026-grid-starter` (STL_DATA_DIR). Only aggregate counts go to `public/data/scouting.json`. Run `npm run check-data`.
- Every number shown to coaches must show its sample size (e.g. `12/57 games`).
- No Riot artwork, names of real people beyond in-game team names, or third-party assets.
