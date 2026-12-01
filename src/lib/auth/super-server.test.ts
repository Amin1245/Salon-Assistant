import { beforeEach, describe, expect, it, vi } from "vitest";
import { SUPER_SESSION_COOKIE, signSuperSession } from "./super-session";

const SECRET = "guard-secret-".padEnd(40, "y");
let cookieValue: string | undefined;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === SUPER_SESSION_COOKIE && cookieValue ? { value: cookieValue } : undefined,
  }),
}));
let storedVersion: number | null = 0;
vi.mock("@/lib/prisma", () => ({
  prisma: {
    superAdminUser: {
      findUnique: async () => (storedVersion === null ? null : { sessionVersion: storedVersion }),
    },
  },
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

process.env.DATABASE_URL ??= "postgresql://unused@localhost:5432/unused";
process.env.PLATFORM_ROOT_DOMAIN = "example.com";
process.env.SUPER_ADMIN_SESSION_SECRET = SECRET;
process.env.AUDIT_HASH_SECRET = "a".repeat(32);

const { requireSuperSession } = await import("./super-server");

describe("requireSuperSession", () => {
  beforeEach(() => {
    cookieValue = undefined;
    storedVersion = 0;
  });

  it("redirects to the login page without a session", async () => {
    await expect(requireSuperSession()).rejects.toThrow("REDIRECT:/super/login");
  });

  it("redirects when the cookie is not a valid super session", async () => {
    cookieValue = "garbage";
    await expect(requireSuperSession()).rejects.toThrow("REDIRECT:/super/login");
  });

  it("returns the session for a valid cookie", async () => {
    cookieValue = await signSuperSession(
      { userId: "u1", email: "owner@example.com", version: 0 },
      SECRET,
    );
    await expect(requireSuperSession()).resolves.toEqual({
      userId: "u1",
      email: "owner@example.com",
      version: 0,
    });
  });

  it("redirects when the session version is outdated", async () => {
    cookieValue = await signSuperSession(
      { userId: "u1", email: "owner@example.com", version: 0 },
      SECRET,
    );
    storedVersion = 1;
    await expect(requireSuperSession()).rejects.toThrow("REDIRECT:/super/login");
  });

  it("redirects when the user no longer exists", async () => {
    cookieValue = await signSuperSession(
      { userId: "u1", email: "owner@example.com", version: 0 },
      SECRET,
    );
    storedVersion = null;
    await expect(requireSuperSession()).rejects.toThrow("REDIRECT:/super/login");
  });
});
