import { describe, it, expect } from "vitest";
import { DRAFT_ORDER, newSeries, applyAction, fearlessLocked, finishGame, picksOf, undo, seriesOver, exportMarkdown, setOurSide, nextStep } from "../lib/draft";

const fill = (s: ReturnType<typeof newSeries>, champs: string[]) => {
  for (const c of champs) {
    const r = applyAction(s, c);
    if (typeof r === "string") throw new Error(r + " " + c);
    s = r;
  }
  return s;
};
const twenty = (prefix: string) => Array.from({ length: 20 }, (_, i) => `${prefix}${i}`);

describe("draft order", () => {
  it("has 10 bans and 10 picks, 5 each per side", () => {
    expect(DRAFT_ORDER).toHaveLength(20);
    expect(DRAFT_ORDER.filter((a) => a.type === "ban")).toHaveLength(10);
    for (const side of ["blue", "red"] as const) {
      expect(DRAFT_ORDER.filter((a) => a.side === side && a.type === "pick")).toHaveLength(5);
      expect(DRAFT_ORDER.filter((a) => a.side === side && a.type === "ban")).toHaveLength(5);
    }
  });
  it("matches pro order B1 R1 R2 B2 B3 R3 in pick phase 1", () => {
    expect(DRAFT_ORDER.slice(6, 12).map((a) => a.side)).toEqual(["blue", "red", "red", "blue", "blue", "red"]);
  });
});

describe("fearless rules", () => {
  it("locks every champion picked in earlier games, not bans", () => {
    let s = newSeries("c9", "opp", 3, "blue");
    s = fill(s, twenty("A"));
    s = finishGame(s, "us");
    const locked = fearlessLocked(s);
    expect(locked.size).toBe(10);
    expect(locked.has("A0")).toBe(false); // A0 was a ban
    expect(locked.has("A6")).toBe(true); // first pick
    expect(applyAction(s, "A6")).toBe("unavailable");
    expect(typeof applyAction(s, "A0")).toBe("object"); // banned last game is fine now
  });
  it("rejects a champion already used in the same game", () => {
    let s = fill(newSeries("c9", "opp"), ["X"]);
    expect(applyAction(s, "X")).toBe("unavailable");
  });
  it("rejects unknown champions when a roster is given", () => {
    expect(applyAction(newSeries("c9", "opp"), "Nope", new Set(["Ahri"]))).toBe("unknown-champion");
  });
  it("assigns picks to the right team by side", () => {
    let s = fill(newSeries("c9", "opp", 3, "red"), twenty("C"));
    const p = picksOf(s.games[0]);
    expect(p.us).toEqual(["C7", "C8", "C11", "C16", "C19"]);
    expect(p.them).toEqual(["C6", "C9", "C10", "C17", "C18"]);
    expect(applyAction(s, "Z")).toBe("draft-complete");
  });
  it("ends a Bo3 at 2 wins and stops opening games", () => {
    let s = newSeries("c9", "opp", 3);
    s = finishGame(fill(s, twenty("a")), "us");
    s = finishGame(fill(s, twenty("b")), "us");
    expect(seriesOver(s)).toBe(true);
    expect(s.games).toHaveLength(2);
  });
  it("undo removes the last action and side swap only before the draft starts", () => {
    let s = fill(newSeries("c9", "opp"), ["Q", "W"]);
    s = undo(s);
    expect(nextStep(s.games[0])).toBe(1);
    expect(setOurSide(s, "red").games[0].ourSide).toBe("blue");
    expect(setOurSide(undo(s), "red").games[0].ourSide).toBe("red");
  });
  it("exports a readable markdown summary", () => {
    let s = finishGame(fill(newSeries("c9", "opp"), twenty("M")), "them");
    const md = exportMarkdown(s, (id) => (id === "c9" ? "Cloud9" : "Rival"));
    expect(md).toContain("# Cloud9 vs Rival — Bo3 (0-1)");
    expect(md).toContain("Rival won");
    expect(md).toContain("Fearless pool used so far (10)");
  });
});
