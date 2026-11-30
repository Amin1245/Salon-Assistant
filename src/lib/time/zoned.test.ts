import { describe, expect, it } from "vitest";
import { endOfLocalDay, localDate, startOfLocalDay } from "./zoned";

const CPH = "Europe/Copenhagen";

describe("zoned day boundaries (Europe/Copenhagen)", () => {
  it("winter: midnight is 23:00 UTC the day before", () => {
    expect(startOfLocalDay("2026-01-15", CPH).toISOString()).toBe("2026-01-14T23:00:00.000Z");
  });

  it("summer: midnight is 22:00 UTC the day before", () => {
    expect(startOfLocalDay("2026-07-15", CPH).toISOString()).toBe("2026-07-14T22:00:00.000Z");
  });

  it("the day clocks go forward (29 Mar 2026) is 23 hours long", () => {
    const start = startOfLocalDay("2026-03-29", CPH).getTime();
    const end = endOfLocalDay("2026-03-29", CPH).getTime();
    expect((end - start) / 3_600_000).toBe(23);
  });

  it("the day clocks go back (25 Oct 2026) is 25 hours long", () => {
    const start = startOfLocalDay("2026-10-25", CPH).getTime();
    const end = endOfLocalDay("2026-10-25", CPH).getTime();
    expect((end - start) / 3_600_000).toBe(25);
  });

  it("end of 31 Dec rolls into the next year", () => {
    expect(endOfLocalDay("2026-12-31", CPH).toISOString()).toBe("2026-12-31T23:00:00.000Z");
  });

  it("localDate reads the Copenhagen calendar day", () => {
    expect(localDate(new Date("2026-07-14T22:30:00Z"), CPH)).toBe("2026-07-15");
    expect(localDate(new Date("2026-07-14T21:30:00Z"), CPH)).toBe("2026-07-14");
  });
});
