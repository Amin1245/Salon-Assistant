import { describe, expect, it } from "vitest";
import { getMessages, pickLanguage } from "./messages";

describe("pickLanguage", () => {
  it.each([
    ["da-DK,da;q=0.9,en;q=0.8", "da"],
    ["en-GB,en;q=0.9", "en"],
    ["de-DE,en;q=0.5", "en"],
    ["fr-FR", "da"],
    ["", "da"],
    [null, "da"],
  ])("%s -> %s", (header, expected) => {
    expect(pickLanguage(header)).toBe(expected);
  });
});

describe("messages", () => {
  it("has Danish text with special characters intact", () => {
    expect(getMessages("da").superLogin.locked).toContain("forsøg");
  });
});
