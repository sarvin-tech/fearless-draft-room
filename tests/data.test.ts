import { describe, it, expect } from "vitest";
import data from "../public/data/scouting.json";
import type { ScoutingData } from "../lib/types";

const d = data as unknown as ScoutingData;
describe("shipped aggregate data", () => {
  it("contains aggregates only (no per-game or per-event records)", () => {
    const s = JSON.stringify(d);
    expect(s).not.toContain("occurredAt");
    expect(s).not.toContain("game_id");
    expect(s).not.toContain("series_id");
  });
  it("includes Cloud9 Kia in both windows", () => {
    for (const w of ["all", "2026"] as const) {
      expect(Object.values(d.windows[w].teams).some((t) => t.name === "Cloud9 Kia")).toBe(true);
    }
  });
  it("confirms hard Fearless in the data (no champion picked twice in a series)", () => {
    expect(d.fearless.repeatPicks).toBe(0);
    expect(d.fearless.seriesChecked).toBeGreaterThan(100);
  });
});
