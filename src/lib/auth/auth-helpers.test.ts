import { describe, expect, it } from "vitest";
import { loginSchema } from "./login-schema";
import { hashPassword, verifyPassword } from "./password";
import { LOGIN_MAX_FAILURES, LOGIN_WINDOW_MS, isLoginLocked, windowStart } from "./rate-limit";
import { hashForAudit } from "../audit";

describe("loginSchema", () => {
  it("normalises the email", () => {
    expect(loginSchema.parse({ email: " Owner@Example.COM ", password: "x" }).email).toBe(
      "owner@example.com",
    );
  });

  it.each([
    [{}],
    [{ email: "not-an-email", password: "x" }],
    [{ email: "a@b.dk", password: "" }],
    [{ email: "a@b.dk", password: "x".repeat(201) }],
    [null],
  ])("rejects %j", (input) => {
    expect(loginSchema.safeParse(input).success).toBe(false);
  });
});

describe("password hashing", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("correct horse battery");
    await expect(verifyPassword("correct horse battery", hash)).resolves.toBe(true);
    await expect(verifyPassword("wrong", hash)).resolves.toBe(false);
  });

  it("returns false when there is no user", async () => {
    await expect(verifyPassword("anything", null)).resolves.toBe(false);
  });
});

describe("login rate limit", () => {
  it("locks at the maximum number of failures", () => {
    expect(isLoginLocked(LOGIN_MAX_FAILURES - 1)).toBe(false);
    expect(isLoginLocked(LOGIN_MAX_FAILURES)).toBe(true);
  });

  it("computes the window start", () => {
    const now = new Date("2026-06-01T12:00:00Z");
    expect(windowStart(now).getTime()).toBe(now.getTime() - LOGIN_WINDOW_MS);
  });
});

describe("hashForAudit", () => {
  it("is stable, case-insensitive and does not contain the input", () => {
    const hash = hashForAudit("Owner@Example.com");
    expect(hash).toBe(hashForAudit("owner@example.com"));
    expect(hash).not.toContain("owner");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
});
