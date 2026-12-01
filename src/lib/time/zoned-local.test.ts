import { describe, expect, it } from "vitest";
import { addDays, isoWeekday, localTimeToInstant } from "./zoned";

const tz = "Europe/Copenhagen";

describe("localTimeToInstant", () => {
  it("handles winter and summer time", () => {
    expect(localTimeToInstant("2026-12-01", 9 * 60, tz).toISOString()).toBe(
      "2026-12-01T08:00:00.000Z",
    );
    expect(localTimeToInstant("2026-07-01", 9 * 60, tz).toISOString()).toBe(
      "2026-07-01T07:00:00.000Z",
    );
  });

  it("is right on both DST change days", () => {
    expect(localTimeToInstant("2026-03-29", 10 * 60, tz).toISOString()).toBe(
      "2026-03-29T08:00:00.000Z",
    );
    expect(localTimeToInstant("2026-10-25", 10 * 60, tz).toISOString()).toBe(
      "2026-10-25T09:00:00.000Z",
    );
  });
});

describe("calendar helpers", () => {
  it("gives ISO weekdays", () => {
    expect(isoWeekday("2026-11-30")).toBe(1); // Monday
    expect(isoWeekday("2026-12-06")).toBe(7); // Sunday
  });

  it("adds days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});
