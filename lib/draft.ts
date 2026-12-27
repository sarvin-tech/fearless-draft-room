import type { ActionType, Side } from "./types";

/**
 * Pro tournament draft order (20 actions), as seen in every GRID LoL feed in the starter data:
 * bans B R B R B R, picks B R R B B R, bans R B R B, picks R B B R.
 */
export const DRAFT_ORDER: ReadonlyArray<{ side: Side; type: ActionType }> = [
  ...(["blue", "red", "blue", "red", "blue", "red"] as Side[]).map((side) => ({ side, type: "ban" as const })),
  ...(["blue", "red", "red", "blue", "blue", "red"] as Side[]).map((side) => ({ side, type: "pick" as const })),
  ...(["red", "blue", "red", "blue"] as Side[]).map((side) => ({ side, type: "ban" as const })),
  ...(["red", "blue", "blue", "red"] as Side[]).map((side) => ({ side, type: "pick" as const })),
];

export function phaseOf(step: number): "Ban phase 1" | "Pick phase 1" | "Ban phase 2" | "Pick phase 2" {
  if (step < 6) return "Ban phase 1";
  if (step < 12) return "Pick phase 1";
  if (step < 16) return "Ban phase 2";
  return "Pick phase 2";
}

export interface GameDraft {
  /** which side our team (Cloud9) is on this game */
  ourSide: Side;
  /** champion name per action, null = not done yet. Length 20. */
  actions: (string | null)[];
  winner: "us" | "them" | null;
}

export interface SeriesState {
  opponentId: string;
  ourTeamId: string;
  bestOf: 1 | 3 | 5;
  games: GameDraft[];
  current: number;
}

export function newGame(ourSide: Side): GameDraft {
  return { ourSide, actions: Array(20).fill(null), winner: null };
}

export function newSeries(ourTeamId: string, opponentId: string, bestOf: 1 | 3 | 5 = 3, ourSide: Side = "blue"): SeriesState {
  return { ourTeamId, opponentId, bestOf, games: [newGame(ourSide)], current: 0 };
}

/** Picks of one game, split by whose they were. */
export function picksOf(game: GameDraft): { us: string[]; them: string[] } {
  const us: string[] = [];
  const them: string[] = [];
  game.actions.forEach((c, i) => {
    if (!c || DRAFT_ORDER[i].type !== "pick") return;
    (DRAFT_ORDER[i].side === game.ourSide ? us : them).push(c);
  });
  return { us, them };
}

export function bansOf(game: GameDraft): string[] {
  return game.actions.filter((c, i): c is string => !!c && DRAFT_ORDER[i].type === "ban");
}

/**
 * Hard Fearless: a champion picked by EITHER team in an earlier game of the series
 * cannot be picked again by anyone. Bans do not carry over.
 */
export function fearlessLocked(series: SeriesState, gameIndex = series.current): Set<string> {
  const locked = new Set<string>();
  for (let g = 0; g < gameIndex; g++) {
    const { us, them } = picksOf(series.games[g]);
    [...us, ...them].forEach((c) => locked.add(c));
  }
  return locked;
}

/** Champions that cannot be chosen at the next action of the current game. */
export function unavailable(series: SeriesState): Set<string> {
  const game = series.games[series.current];
  const out = fearlessLocked(series);
  game.actions.forEach((c) => c && out.add(c));
  return out;
}

export function nextStep(game: GameDraft): number {
  const i = game.actions.findIndex((a) => a === null);
  return i === -1 ? 20 : i;
}

export type ActionError = "draft-complete" | "unavailable" | "unknown-champion";

export function applyAction(series: SeriesState, champion: string, known?: Set<string>): SeriesState | ActionError {
  const game = series.games[series.current];
  const step = nextStep(game);
  if (step >= 20) return "draft-complete";
  if (known && !known.has(champion)) return "unknown-champion";
  if (unavailable(series).has(champion)) return "unavailable";
  const actions = [...game.actions];
  actions[step] = champion;
  const games = series.games.map((g, i) => (i === series.current ? { ...g, actions } : g));
  return { ...series, games };
}

export function undo(series: SeriesState): SeriesState {
  const game = series.games[series.current];
  const step = nextStep(game);
  if (step === 0) return series;
  const actions = [...game.actions];
  actions[step - 1] = null;
  return { ...series, games: series.games.map((g, i) => (i === series.current ? { ...g, actions } : g)) };
}

export function winsNeeded(bestOf: number) {
  return Math.floor(bestOf / 2) + 1;
}

export function score(series: SeriesState) {
  return {
    us: series.games.filter((g) => g.winner === "us").length,
    them: series.games.filter((g) => g.winner === "them").length,
  };
}

export function seriesOver(series: SeriesState) {
  const s = score(series);
  const need = winsNeeded(series.bestOf);
  return s.us >= need || s.them >= need;
}

/** Record the result of the current game and open the next one (loser of the previous game picks side; default keeps side). */
export function finishGame(series: SeriesState, winner: "us" | "them", nextOurSide?: Side): SeriesState {
  const games = series.games.map((g, i) => (i === series.current ? { ...g, winner } : g));
  const updated = { ...series, games };
  if (seriesOver(updated) || games.length >= series.bestOf) return updated;
  const side = nextOurSide ?? series.games[series.current].ourSide;
  return { ...updated, games: [...games, newGame(side)], current: games.length };
}

export function setOurSide(series: SeriesState, side: Side): SeriesState {
  const game = series.games[series.current];
  if (nextStep(game) > 0) return series; // can't swap sides after the draft started
  return { ...series, games: series.games.map((g, i) => (i === series.current ? { ...g, ourSide: side } : g)) };
}

/** Plain-text export for coaching staff (paste into notes/Discord instead of a spreadsheet). */
export function exportMarkdown(series: SeriesState, teamName: (id: string) => string): string {
  const us = teamName(series.ourTeamId);
  const them = teamName(series.opponentId);
  const s = score(series);
  const lines = [`# ${us} vs ${them} — Bo${series.bestOf} (${s.us}-${s.them})`, ""];
  series.games.forEach((g, i) => {
    const p = picksOf(g);
    const bans = g.actions.map((c, k) => ({ c, k })).filter(({ c, k }) => c && DRAFT_ORDER[k].type === "ban");
    const ourBans = bans.filter(({ k }) => DRAFT_ORDER[k].side === g.ourSide).map(({ c }) => c);
    const theirBans = bans.filter(({ k }) => DRAFT_ORDER[k].side !== g.ourSide).map(({ c }) => c);
    lines.push(`## Game ${i + 1} — ${us} on ${g.ourSide}${g.winner ? ` — ${g.winner === "us" ? us : them} won` : ""}`);
    lines.push(`- ${us} bans: ${ourBans.join(", ") || "-"}`);
    lines.push(`- ${them} bans: ${theirBans.join(", ") || "-"}`);
    lines.push(`- ${us} picks: ${p.us.join(", ") || "-"}`);
    lines.push(`- ${them} picks: ${p.them.join(", ") || "-"}`);
    lines.push("");
  });
  const locked = fearlessLocked(series, series.games.length);
  lines.push(`Fearless pool used so far (${locked.size}): ${[...locked].sort().join(", ") || "-"}`);
  return lines.join("\n");
}
