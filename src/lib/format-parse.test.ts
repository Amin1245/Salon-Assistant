import { describe, expect, it } from "vitest";
import { parseMajorToMinor } from "./format";

describe("parseMajorToMinor", () => {
  it("parses whole and decimal amounts with dot or comma", () => {
    expect(parseMajorToMinor("299")).toBe(29900);
    expect(parseMajorToMinor("299.5")).toBe(29950);
    expect(parseMajorToMinor("299,50")).toBe(29950);
    expect(parseMajorToMinor(" 0.07 ")).toBe(7);
    expect(parseMajorToMinor("0")).toBe(0);
  });

  it("rejects negative, empty, too precise or non-numeric input", () => {
    for (const bad of ["", "-1", "1.234", "abc", "1e3", "1.", ".5", "12345678"]) {
      expect(parseMajorToMinor(bad)).toBeNull();
    }
  });
});
