export interface ChampStat {
  /** picks by this team */ p: number;
  /** wins when this team picked it */ w: number;
  /** banned BY this team */ bb: number;
  /** banned AGAINST this team (by its opponents) */ ba: number;
  /** bans in phase 1 (actions 1-6) / phase 2 (actions 13-16) */ b1: number; b2: number;
  /** picks made in the first pick phase (actions 7-12) */ p1: number;
  /** picks by game number in the series: game 1, game 2, game 3+ */ g1: number; g2: number; g3: number;
}

export interface TeamStats {
  id: string;
  name: string;
  games: number;
  wins: number;
  blue: number;
  blueWins: number;
  series: number;
  /** games played as game 1, game 2, game 3+ of a series */
  byGameNumber: [number, number, number];
  lastPlayed: string;
  events: string[];
  /** games where this team took the first grubs / dragon / herald / tower / blood */
  firsts: Partial<Record<"grubs" | "dragon" | "herald" | "tower" | "blood" | "baron", number>>;
  champs: Record<string, ChampStat>;
}

export interface WindowStats {
  games: number;
  teams: Record<string, TeamStats>;
  champions: Record<string, { p: number; w: number; b: number }>;
}

export interface ScoutingData {
  source: string;
  fearless: { seriesChecked: number; repeatPicks: number };
  windows: Record<"all" | "2026", WindowStats>;
  model: { name: string; backtest_2025_to_2026: { trainGames: number; testGames: number; accuracy: number | null } };
  range: [string, string];
}

export type Side = "blue" | "red";
export type ActionType = "ban" | "pick";
