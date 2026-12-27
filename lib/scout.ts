import type { ChampStat, TeamStats, WindowStats } from "./types";

export const pct = (a: number, b: number) => (b > 0 ? Math.round((100 * a) / b) : 0);
/** Win rate shrunk toward 50% so 2/2 does not look better than 14/20. */
export const smoothedWinRate = (w: number, n: number, k = 3) => (w + k) / (n + 2 * k);
const logOdds = (w: number, n: number, k: number) => Math.log((w + k) / (n - w + k));

export type Bucket = 1 | 2 | 3; // game 1, game 2, game 3+

export function bucketOf(gameNumber: number): Bucket {
  return gameNumber <= 1 ? 1 : gameNumber === 2 ? 2 : 3;
}

function picksInBucket(c: ChampStat, b: Bucket) {
  return b === 1 ? c.g1 : b === 2 ? c.g2 : c.g3;
}

export interface Evidence {
  champion: string;
  score: number;
  reason: string;
  /** numbers behind the reason, so coaches see sample size */
  evidence: string;
}

/**
 * Ban targets against an opponent: what they play most and win with, weighted toward
 * what they play at this point of a Fearless series. Unavailable champions are skipped.
 */
export function banTargets(opp: TeamStats, gameNumber: number, unavailable: Set<string>, limit = 5): Evidence[] {
  const b = bucketOf(gameNumber);
  const gamesInBucket = opp.byGameNumber[b - 1] || 0;
  const out: Evidence[] = [];
  for (const [champion, c] of Object.entries(opp.champs)) {
    if (unavailable.has(champion) || c.p < 2) continue;
    const pickRate = c.p / opp.games;
    const bucketRate = gamesInBucket ? picksInBucket(c, b) / gamesInBucket : pickRate;
    const wr = smoothedWinRate(c.w, c.p);
    const priority = c.p ? c.p1 / c.p : 0; // share of picks taken in the first rotation
    const score = (0.5 * pickRate + 0.5 * bucketRate) * (0.5 + wr) * (1 + 0.5 * priority);
    out.push({
      champion,
      score,
      reason: priority >= 0.6 ? "early-priority pick" : wr >= 0.6 ? "high win rate" : "comfort pick",
      evidence: `picked ${c.p}/${opp.games} games (${pct(c.p, opp.games)}%), won ${c.w}/${c.p}; ${picksInBucket(c, b)}/${gamesInBucket} in ${b === 3 ? "game 3+" : `game ${b}`}`,
    });
  }
  return out.sort((a, b2) => b2.score - a.score).slice(0, limit);
}

/** Our comfort picks still available, with a warning when the opponent likes to ban them. */
export function pickSuggestions(us: TeamStats, opp: TeamStats | undefined, unavailable: Set<string>, limit = 5): Evidence[] {
  const out: Evidence[] = [];
  for (const [champion, c] of Object.entries(us.champs)) {
    if (unavailable.has(champion) || c.p < 2) continue;
    const wr = smoothedWinRate(c.w, c.p);
    const comfort = c.p / us.games;
    const banRisk = opp ? (opp.champs[champion]?.bb ?? 0) / opp.games : 0;
    const score = wr * (0.3 + comfort);
    out.push({
      champion,
      score,
      reason: banRisk >= 0.25 ? `opponent bans it ${pct(opp!.champs[champion]!.bb, opp!.games)}% of games` : wr >= 0.6 ? "strong for us" : "comfort",
      evidence: `we picked ${c.p}/${us.games} (${pct(c.p, us.games)}%), won ${c.w}/${c.p} (${pct(c.w, c.p)}%)`,
    });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

export interface Insight {
  title: string;
  detail: string;
}

/** Plain-language scouting lines, each with the sample size behind it. */
export function insights(team: TeamStats): Insight[] {
  const champs = Object.entries(team.champs);
  const out: Insight[] = [];
  const topBans = champs.filter(([, c]) => c.b1 > 0).sort((a, b) => b[1].b1 - a[1].b1).slice(0, 3);
  if (topBans.length)
    out.push({
      title: "First-rotation bans",
      detail: topBans.map(([n, c]) => `${n} ${c.b1}/${team.games} (${pct(c.b1, team.games)}%)`).join(" · "),
    });
  const topPicks = champs.filter(([, c]) => c.p > 0).sort((a, b) => b[1].p - a[1].p).slice(0, 3);
  if (topPicks.length)
    out.push({
      title: "Most played",
      detail: topPicks.map(([n, c]) => `${n} ${c.p}/${team.games}, won ${c.w}`).join(" · "),
    });
  const [g1, , g3] = team.byGameNumber;
  let shiftFound = false;
  if (g1 >= 3 && g3 >= 3) {
    const shift = champs
      .map(([n, c]) => ({ n, c, d: c.g1 / g1 - c.g3 / g3 }))
      .filter((x) => x.c.g1 >= 2)
      .sort((a, b) => b.d - a.d)[0];
    if (shift && shift.d > 0.1) {
      shiftFound = true;
      out.push({
        title: "Fearless shift (game 1 → game 3+)",
        detail: `${shift.n}: ${shift.c.g1}/${g1} game 1s (${pct(shift.c.g1, g1)}%) but ${shift.c.g3}/${g3} game 3+ (${pct(shift.c.g3, g3)}%)`,
      });
    }
    const late = champs
      .map(([n, c]) => ({ n, c, d: c.g3 / g3 - c.g1 / g1 }))
      .filter((x) => x.c.g3 >= 2)
      .sort((a, b) => b.d - a.d)[0];
    if (late && late.d > 0.1)
      out.push({
        title: "Saved for late games",
        detail: `${late.n}: ${late.c.g3}/${g3} game 3+ (${pct(late.c.g3, g3)}%) vs ${late.c.g1}/${g1} game 1s`,
      });
  }
  if (!shiftFound)
    out.push({
      title: "Fearless shift (game 1 → game 3+)",
      detail:
        g1 >= 3 && g3 >= 3
          ? `no clear shift: no champion's game-1 pick rate drops by more than 10 points in game 3+ (n=${g1} game 1s, ${g3} game 3+)`
          : `not enough data yet: ${g1} game 1s and ${g3} game 3+ games (need 3+ of each)`,
    });
  const respect = champs.filter(([, c]) => c.ba > 0).sort((a, b) => b[1].ba - a[1].ba)[0];
  if (respect)
    out.push({
      title: "What opponents ban against them",
      detail: `${respect[0]} banned vs them in ${respect[1].ba}/${team.games} games (${pct(respect[1].ba, team.games)}%)`,
    });
  const f = team.firsts;
  out.push({
    title: "Early objectives",
    detail: `first grubs ${pct(f.grubs ?? 0, team.games)}% · first dragon ${pct(f.dragon ?? 0, team.games)}% · first herald ${pct(f.herald ?? 0, team.games)}% · first tower ${pct(f.tower ?? 0, team.games)}% (n=${team.games})`,
  });
  out.push({
    title: "Side",
    detail: `blue ${team.blueWins}/${team.blue} (${pct(team.blueWins, team.blue)}%) · red ${team.wins - team.blueWins}/${team.games - team.blue} (${pct(team.wins - team.blueWins, team.games - team.blue)}%)`,
  });
  return out;
}

/**
 * Indicative win probability for the current draft: team strength + smoothed champion win rates.
 * Same formula as pipeline/aggregate.py's backtest; it is a rough guide, not a prediction engine.
 */
export function winProbability(w: WindowStats, us: TeamStats, opp: TeamStats, ourPicks: string[], theirPicks: string[]): number {
  const champLo = (c: string) => {
    const s = w.champions[c];
    return s ? logOdds(s.w, s.p, 10) : 0;
  };
  const sUs = logOdds(us.wins, us.games, 5) + 0.2 * ourPicks.reduce((a, c) => a + champLo(c), 0);
  const sThem = logOdds(opp.wins, opp.games, 5) + 0.2 * theirPicks.reduce((a, c) => a + champLo(c), 0);
  return 1 / (1 + Math.exp(-(sUs - sThem)));
}

export function findTeam(w: WindowStats, query: string): TeamStats | undefined {
  const q = query.toLowerCase();
  return Object.values(w.teams).find((t) => t.name.toLowerCase().includes(q));
}

export function allChampions(w: WindowStats): string[] {
  return Object.keys(w.champions).sort((a, b) => a.localeCompare(b));
}
