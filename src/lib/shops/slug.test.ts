import { describe, expect, it } from "vitest";
import { slugSchema, suggestSlug } from "./slug";

describe("slugSchema", () => {
  it.each(["salon", "salon-1", "Salon-One", "ab"])("accepts %s", (slug) => {
    expect(slugSchema.safeParse(slug).success).toBe(true);
  });

  it.each([
    "a",
    "-salon",
    "salon-",
    "sa--lon",
    "sa_lon",
    "salon.dk",
    "www",
    "admin",
    "super",
    "æble",
  ])("rejects %s", (slug) => {
    expect(slugSchema.safeParse(slug).success).toBe(false);
  });

  it("lowercases", () => {
    expect(slugSchema.parse("Salon-One")).toBe("salon-one");
  });
});

describe("suggestSlug", () => {
  it.each([
    ["Frisør Østerbro", "frisoer-oesterbro"],
    ["LA Amin Frisør", "la-amin-frisoer"],
    ["  Café & Co.  ", "cafe-co"],
    ["Ålborg Hår", "aalborg-haar"],
  ])("%s -> %s", (name, slug) => {
    expect(suggestSlug(name)).toBe(slug);
  });
});
