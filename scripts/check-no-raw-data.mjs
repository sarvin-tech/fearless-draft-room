// Fails if any licensed GRID data file is tracked by git (redistribution guard).
import { execSync } from "node:child_process";
const files = execSync("git ls-files", { encoding: "utf8" }).split("\n");
const bad = files.filter((f) => /\.(zst|jsonl|parquet|sqlite|duckdb)$/i.test(f) || /stl-hackathon-2026-grid-starter|lol_games\.json/.test(f));
if (bad.length) { console.error("Licensed data must not be committed:\n" + bad.join("\n")); process.exit(1); }
console.log("OK: no raw GRID data tracked (" + files.length + " files checked)");
