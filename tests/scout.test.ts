import { describe, it, expect } from "vitest";
import { banTargets, pickSuggestions, insights, winProbability, smoothedWinRate, bucketOf } from "../lib/scout";
import type { TeamStats, WindowStats, ChampStat } from "../lib/types";

const c = (o: Partial<ChampStat>): ChampStat => ({ p: 0, w: 0, bb: 0, ba: 0, b1: 0, b2: 0, p1: 0, g1: 0, g2: 0, g3: 0, ...o });
const team = (id: string, champs: Record<string, ChampStat>, wins = 10): TeamStats => ({
  id, name: id, games: 20, wins, blue: 10, blueWins: 6, series: 8, byGameNumber: [8, 7, 5], lastPlayed: "2026-06-01",
  events: [], firsts: { grubs: 12, dragon: 9, herald: 10, tower: 11 }, champs,
});

const opp = team("opp", {
  Azir: c({ p: 10, w: 8, p1: 9, g1: 6, g2: 3, g3: 1, b1: 0 }),
  Rell: c({ p: 4, w: 1, g1: 0, g2: 1, g3: 3 }),
  Ahri: c({ p: 1, w: 1 }),
  Kalista: c({ bb: 9, b1: 9 }),
});
const us = team("c9", { Jinx: c({ p: 8, w: 6 }), Ezreal: c({ p: 3, w: 0 }), Rumble: c({ p: 5, w: 4 }) }, 12);

describe("scouting", () => {
  it("smooths small samples toward 50%", () => {
    expect(smoothedWinRate(2, 2)).toBeLessThan(smoothedWinRate(14, 20));
    expect(bucketOf(1)).toBe(1); expect(bucketOf(4)).toBe(3);
  });
  it("ranks the opponent's priority pick first and skips unavailable or tiny samples", () => {
    const t = banTargets(opp, 1, new Set());
    expect(t[0].champion).toBe("Azir");
    expect(t.find((x) => x.champion === "Ahri")).toBeUndefined();
    expect(t[0].evidence).toContain("picked 10/20");
    expect(banTargets(opp, 1, new Set(["Azir"]))[0].champion).toBe("Rell");
  });
  it("weights game-3+ habits in late games", () => {
    const g1 = banTargets(opp, 1, new Set()).find((x) => x.champion === "Rell")!.score;
    const g3 = banTargets(opp, 3, new Set()).find((x) => x.champion === "Rell")!.score;
    expect(g3).toBeGreaterThan(g1);
  });
  it("suggests our strongest available picks and flags ban risk", () => {
    const oppBansJinx = team("opp2", { Jinx: c({ bb: 10 }) });
    const s = pickSuggestions(us, oppBansJinx, new Set());
    expect(s[0].champion).toBe("Jinx");
    expect(s[0].reason).toContain("opponent bans it 50%");
    expect(pickSuggestions(us, opp, new Set(["Jinx"]))[0].champion).toBe("Rumble");
  });
  it("produces insights with sample sizes", () => {
    const i = insights(opp);
    expect(i.find((x) => x.title.startsWith("First-rotation"))!.detail).toContain("Kalista 9/20");
    expect(i.find((x) => x.title.startsWith("Fearless shift"))!.detail).toContain("Azir");
    expect(i.find((x) => x.title === "Saved for late games")!.detail).toContain("Rell");
  });
  it("win probability rises with stronger champions and stays in (0,1)", () => {
    const w: WindowStats = { games: 100, teams: {}, champions: { Good: { p: 50, w: 40, b: 0 }, Bad: { p: 50, w: 10, b: 0 } } };
    const even = team("x", {}, 10);
    const a = winProbability(w, even, even, ["Good"], ["Bad"]);
    const b = winProbability(w, even, even, ["Bad"], ["Good"]);
    expect(a).toBeGreaterThan(0.5); expect(b).toBeLessThan(0.5); expect(a + b).toBeCloseTo(1, 5);
  });
  it("says when there is too little data for a Fearless shift instead of hiding the row", () => {
    const small = { ...team("small", { Azir: c({ p: 2, w: 1, g1: 2 }) }), byGameNumber: [2, 1, 0] as [number, number, number] };
    const row = insights(small).find((i) => i.title.startsWith("Fearless shift"));
    expect(row?.detail).toContain("not enough data");
  });
});
