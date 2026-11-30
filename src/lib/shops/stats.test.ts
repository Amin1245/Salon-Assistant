import { describe, expect, it } from "vitest";
import { salonStats } from "./stats";

const tz = "Europe/Copenhagen";
const now = new Date("2026-12-01T10:00:00Z");

describe("salonStats", () => {
  it("counts each status and trials ending within 7 days", () => {
    const stats = salonStats(
      [
        { status: "ACTIVE", trialEndsOn: null },
        { status: "TRIAL", trialEndsOn: "2026-12-01" },
        { status: "TRIAL", trialEndsOn: "2026-12-08" },
        { status: "TRIAL", trialEndsOn: "2026-12-09" },
        { status: "TRIAL", trialEndsOn: "2026-11-30" },
        { status: "PAUSED", trialEndsOn: "2026-12-02" },
        { status: "SUSPENDED", trialEndsOn: null },
      ],
      now,
      tz,
    );
    expect(stats).toEqual({ active: 1, trial: 4, endingSoon: 2, paused: 2 });
  });

  it("returns zeros for no salons", () => {
    expect(salonStats([], now, tz)).toEqual({ active: 0, trial: 0, endingSoon: 0, paused: 0 });
  });
});
