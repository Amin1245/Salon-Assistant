import { describe, expect, it } from "vitest";
import { parseCustomDomain } from "./hostname";

describe("blocked custom domains", () => {
  it("refuses hosting names, non-public suffixes and a doubled www", () => {
    for (const bad of [
      "salon.vercel.app",
      "vercel.app",
      "x.vercel-dns.com",
      "foo.localhost",
      "printer.local",
      "a.internal",
      "www.www.mysalon.dk",
    ]) {
      expect(parseCustomDomain(bad, "platform.dk")).toEqual({ ok: false, error: "invalid_domain" });
    }
  });

  it("still accepts look-alikes that are real domains", () => {
    expect(parseCustomDomain("myvercel.app.dk", "platform.dk")).toEqual({
      ok: true,
      hostname: "myvercel.app.dk",
    });
    expect(parseCustomDomain("localhost-salon.dk", "platform.dk").ok).toBe(true);
  });
});
