import { describe, it, expect } from "vitest";
import { parseScoutParams, scoutQuery } from "../lib/url";

describe("scout URL state", () => {
  it("round-trips team and window", () => {
    const q = scoutQuery("53165", "all");
    expect(q).toBe("?team=53165&win=all");
    expect(parseScoutParams(q)).toEqual({ teamId: "53165", win: "all" });
  });
  it("defaults to the 2026 window and omits defaults from the URL", () => {
    expect(parseScoutParams("")).toEqual({ teamId: "", win: "2026" });
    expect(parseScoutParams("?win=bogus").win).toBe("2026");
    expect(scoutQuery("", "2026")).toBe("");
  });
});
