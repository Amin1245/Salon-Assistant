import { describe, expect, it } from "vitest";
import { isApexDomain, parseCustomDomain } from "./hostname";

const root = "platform.dk";

describe("parseCustomDomain", () => {
  it("normalises what an admin types", () => {
    expect(parseCustomDomain("MySalon.dk", root)).toEqual({ ok: true, hostname: "mysalon.dk" });
    expect(parseCustomDomain(" https://www.mysalon.dk/booking?x=1 ", root)).toEqual({
      ok: true,
      hostname: "mysalon.dk",
    });
    expect(parseCustomDomain("booking.mysalon.dk.", root)).toEqual({
      ok: true,
      hostname: "booking.mysalon.dk",
    });
  });

  it("converts Danish letters to punycode", () => {
    const result = parseCustomDomain("frisør-ærø.dk", root);
    expect(result.ok).toBe(true);
    expect(result.ok && result.hostname.startsWith("xn--")).toBe(true);
  });

  it("refuses the platform's own domain and its subdomains", () => {
    expect(parseCustomDomain("platform.dk", root)).toEqual({ ok: false, error: "platform_domain" });
    expect(parseCustomDomain("demo.platform.dk", root)).toEqual({
      ok: false,
      error: "platform_domain",
    });
  });

  it("refuses things that are not domains", () => {
    for (const bad of [
      "",
      "localhost",
      "1.2.3.4",
      "user@mysalon.dk",
      "my salon.dk",
      "[::1]",
      "-a.dk",
      "a..dk",
    ]) {
      expect(parseCustomDomain(bad, root)).toEqual({ ok: false, error: "invalid_domain" });
    }
  });
});

describe("isApexDomain", () => {
  it("tells apex from subdomain", () => {
    expect(isApexDomain("mysalon.dk")).toBe(true);
    expect(isApexDomain("booking.mysalon.dk")).toBe(false);
  });
});
