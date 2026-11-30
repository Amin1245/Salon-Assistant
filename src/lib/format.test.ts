import { describe, expect, it } from "vitest";
import { formatMoneyMinor } from "./format";

describe("formatMoneyMinor", () => {
  it("formats øre as Danish kroner", () => {
    expect(formatMoneyMinor(29900, "DKK", "da-DK").replace(/\s/g, " ")).toBe("299,00 kr.");
  });

  it("keeps the øre exactly", () => {
    expect(formatMoneyMinor(1, "DKK", "en-GB")).toContain("0.01");
    expect(formatMoneyMinor(0, "EUR", "en-GB")).toBe("€0.00");
  });
});
