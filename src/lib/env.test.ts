import { describe, expect, it } from "vitest";
import { parseServerEnv } from "./env";

const valid = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
  PLATFORM_ROOT_DOMAIN: "Example.com",
  SUPER_ADMIN_SESSION_SECRET: "a".repeat(32),
  AUDIT_HASH_SECRET: "b".repeat(32),
};

describe("parseServerEnv", () => {
  it("accepts a valid environment and lowercases the root domain", () => {
    expect(parseServerEnv(valid).PLATFORM_ROOT_DOMAIN).toBe("example.com");
  });

  it("fails fast with every problem listed", () => {
    expect(() =>
      parseServerEnv({
        PLATFORM_ROOT_DOMAIN: "https://example.com",
        SUPER_ADMIN_SESSION_SECRET: "short",
      }),
    ).toThrow(/DATABASE_URL.*PLATFORM_ROOT_DOMAIN.*SUPER_ADMIN_SESSION_SECRET/);
  });
});
