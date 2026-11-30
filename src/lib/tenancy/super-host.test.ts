import { describe, expect, it } from "vitest";
import { isSuperAdminRequestAllowed } from "./super-host";

const ROOT = "example.com";

describe("isSuperAdminRequestAllowed", () => {
  it.each([
    ["/super", "example.com", true],
    ["/super/login", "www.example.com:443", true],
    ["/api/super/login", "EXAMPLE.com", true],
    ["/super", "salon.example.com", false],
    ["/super/login", "mysalon.dk", false],
    ["/api/super/logout", "salon.example.com", false],
    ["/super", null, false],
    ["/super", "super.example.com", false],
    ["/booking", "salon.example.com", true],
    ["/superb", "salon.example.com", true],
  ])("%s on %s -> %s", (path, host, expected) => {
    expect(isSuperAdminRequestAllowed(path, host, ROOT)).toBe(expected);
  });
});
