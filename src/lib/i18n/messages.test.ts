import { describe, expect, it } from "vitest";
import { getSiteMessages, pickLanguage } from "./messages";
import { adminMessages } from "./admin-messages";

describe("pickLanguage (public sites)", () => {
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

describe("site messages", () => {
  it("has both languages", () => {
    expect(getSiteMessages("da").common.languageName).toBe("Dansk");
    expect(getSiteMessages("en").common.languageName).toBe("English");
  });
});

describe("admin messages", () => {
  it("are English only", () => {
    expect(adminMessages.superLogin.submit).toBe("Sign in");
  });
});
