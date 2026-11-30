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
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

process.env.DATABASE_URL ??= "postgresql://unused@localhost:5432/unused";
process.env.PLATFORM_ROOT_DOMAIN = "example.com";
process.env.SUPER_ADMIN_SESSION_SECRET = SECRET;

const { requireSuperSession } = await import("./super-server");

describe("requireSuperSession", () => {
  beforeEach(() => {
    cookieValue = undefined;
  });

  it("redirects to the login page without a session", async () => {
    await expect(requireSuperSession()).rejects.toThrow("REDIRECT:/super/login");
  });

  it("redirects when the cookie is not a valid super session", async () => {
    cookieValue = "garbage";
    await expect(requireSuperSession()).rejects.toThrow("REDIRECT:/super/login");
  });

  it("returns the session for a valid cookie", async () => {
    cookieValue = await signSuperSession({ userId: "u1", email: "owner@example.com" }, SECRET);
    await expect(requireSuperSession()).resolves.toEqual({
      userId: "u1",
      email: "owner@example.com",
    });
  });
});
