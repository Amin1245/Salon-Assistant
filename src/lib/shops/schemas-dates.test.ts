import { describe, expect, it } from "vitest";
import { createShopSchema } from "./schemas";

const base = { name: "Date Test", slug: "date-test" };

describe("trial end date validation", () => {
  it("accepts real calendar dates, including a leap day", () => {
    for (const trialEndsOn of ["2026-12-31", "2028-02-29", "2027-01-01"]) {
      expect(createShopSchema.safeParse({ ...base, trialEndsOn }).success).toBe(true);
    }
  });

  it("rejects impossible dates instead of rolling them over", () => {
    for (const trialEndsOn of [
      "2026-02-30",
      "2027-02-29",
      "2026-04-31",
      "2026-13-01",
      "2026-00-10",
    ]) {
      expect(createShopSchema.safeParse({ ...base, trialEndsOn }).success).toBe(false);
    }
  });
});
