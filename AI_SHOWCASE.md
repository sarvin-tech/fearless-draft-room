# How AI and JetBrains shaped Fearless Draft Room

I built Fearless Draft Room in one weekend for coaches who prepare Fearless Bo3/Bo5 series in League of Legends. The hard part was not the UI, it was the data rules: GRID data can only ship as aggregates, so the pipeline writes counts only, and CI fails if a raw file is ever tracked.

AI helped me move fast on the first version: scaffolding the Next.js pages, drafting the aggregation script and writing the first round of tests. I treated it like a quick junior pair: useful for a first pass, never trusted without checks. Every number on screen was verified against the source files, and the win-chance model is shown with its real backtest (57.6% on 443 unseen 2026 games), so nobody mistakes it for a prediction.

WebStorm is where the product got finished. I cloned the repo with its GitHub integration, ran install, the dev server and the 18-test Vitest suite from the built-in terminal, and built the "Copy share link" feature in the Draft Room by hand in the editor, so a coach can send a teammate straight into the same opponent and data window. I committed and pushed it from WebStorm's Commit window (commit 6c424dc).

The lesson: AI is good at the first 70%. The last 30%, the part a coach actually feels, came from slow, careful work in a real IDE.
