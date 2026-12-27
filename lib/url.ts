/** Shareable Scout URL state: ?team=<id>&win=2026|all */
export type Win = "2026" | "all";

export function parseScoutParams(search: string): { teamId: string; win: Win } {
  const p = new URLSearchParams(search);
  return { teamId: p.get("team") ?? "", win: p.get("win") === "all" ? "all" : "2026" };
}

export function scoutQuery(teamId: string, win: Win): string {
  const p = new URLSearchParams();
  if (teamId) p.set("team", teamId);
  if (win !== "2026") p.set("win", win);
  const s = p.toString();
  return s ? `?${s}` : "";
}
