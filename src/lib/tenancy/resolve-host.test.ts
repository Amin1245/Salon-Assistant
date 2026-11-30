import { describe, expect, it } from "vitest";
import { normalizeHost, resolveHost } from "./resolve-host";

const ROOT = "example.com";

describe("resolveHost", () => {
  it.each([
    ["salon.example.com", { type: "subdomain", key: "salon" }],
    ["SALON.Example.com:3000", { type: "subdomain", key: "salon" }],
    ["www.salon.example.com", { type: "subdomain", key: "salon" }],
    ["salon.example.com.", { type: "subdomain", key: "salon" }],
    ["example.com", { type: "platform" }],
    ["www.example.com", { type: "platform" }],
    ["EXAMPLE.COM:443", { type: "platform" }],
    ["book.mysalon.dk", { type: "custom", key: "book.mysalon.dk" }],
    ["www.mysalon.dk", { type: "custom", key: "mysalon.dk" }],
    ["a.b.example.com", { type: "unknown" }],
    ["admin.example.com", { type: "unknown" }],
    ["api.example.com", { type: "unknown" }],
    ["", { type: "unknown" }],
    ["   ", { type: "unknown" }],
    ["localhost", { type: "unknown" }],
    ["127.0.0.1:3000", { type: "unknown" }],
    ["[::1]:3000", { type: "unknown" }],
    ["salon.example.com:abc", { type: "unknown" }],
    ["bad_host.example.com", { type: "unknown" }],
    ["-salon.example.com", { type: "unknown" }],
    ["notexample.com", { type: "custom", key: "notexample.com" }],
  ])("%s", (host, expected) => {
    expect(resolveHost(host, ROOT)).toEqual(expected);
  });

  it("returns unknown for missing hosts and never throws", () => {
    expect(resolveHost(null, ROOT)).toEqual({ type: "unknown" });
    expect(resolveHost(undefined, ROOT)).toEqual({ type: "unknown" });
    expect(resolveHost("x".repeat(500), ROOT)).toEqual({ type: "unknown" });
  });

  it("returns unknown when the platform root domain is invalid", () => {
    expect(resolveHost("salon.example.com", "not a domain")).toEqual({ type: "unknown" });
  });
});

describe("normalizeHost", () => {
  it("lowercases and strips the port", () => {
    expect(normalizeHost(" Salon.Example.COM:8080 ")).toBe("salon.example.com");
  });
});
