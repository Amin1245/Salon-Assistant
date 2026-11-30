import { describe, expect, it } from "vitest";
import { parseMajorToMinor } from "./format";
import { createPlanSchema } from "./shops/schemas";

describe("price limits agree between the form and the server", () => {
  it("accepts the largest price the form allows", () => {
    const priceMinor = parseMajorToMinor("999999.99");
    expect(priceMinor).toBe(99_999_999);
    expect(createPlanSchema.safeParse({ name: "Max", priceMinor, currency: "DKK" }).success).toBe(
      true,
    );
  });

  it("rejects a price above that in the form", () => {
    expect(parseMajorToMinor("1000000")).toBeNull();
  });
});

describe("plan currency", () => {
  it("accepts two-decimal currencies", () => {
    for (const currency of ["DKK", "eur", "SEK"]) {
      expect(createPlanSchema.safeParse({ name: "Plan", priceMinor: 100, currency }).success).toBe(
        true,
      );
    }
  });

  it("rejects currencies with zero or three decimals, and unknown codes", () => {
    for (const currency of ["JPY", "KWD", "ZZZ1", "XX"]) {
      expect(createPlanSchema.safeParse({ name: "Plan", priceMinor: 100, currency }).success).toBe(
        false,
      );
    }
  });
});
