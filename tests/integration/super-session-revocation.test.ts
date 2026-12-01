import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { SUPER_SESSION_COOKIE, signSuperSession } from "@/lib/auth/super-session";

let cookieValue: string | undefined;
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === SUPER_SESSION_COOKIE && cookieValue ? { value: cookieValue } : undefined,
  }),
}));

const prisma = new PrismaClient();
const SECRET = process.env.SUPER_ADMIN_SESSION_SECRET ?? "";

const { getSuperSession } = await import("@/lib/auth/super-server");
const { POST: logout } = await import("@/app/api/super/logout/route");

beforeEach(async () => {
  cookieValue = undefined;
  await prisma.auditLog.deleteMany();
  await prisma.superAdminUser.deleteMany();
});

afterAll(async () => {
  await prisma.auditLog.deleteMany();
  await prisma.superAdminUser.deleteMany();
  await prisma.$disconnect();
});

async function tokenFor(userId: string, version: number) {
  return signSuperSession({ userId, email: "owner@example.com", version }, SECRET);
}

describe("super session revocation", () => {
  it("accepts a token whose user exists with the same version", async () => {
    const user = await prisma.superAdminUser.create({
      data: { email: "owner@example.com", passwordHash: "x" },
    });
    cookieValue = await tokenFor(user.id, 0);
    await expect(getSuperSession()).resolves.toMatchObject({ userId: user.id });
  });

  it("rejects a token for a deleted user", async () => {
    cookieValue = await tokenFor("deleted-user", 0);
    await expect(getSuperSession()).resolves.toBeNull();
  });

  it("revokes every copy of the token on logout", async () => {
    const user = await prisma.superAdminUser.create({
      data: { email: "owner@example.com", passwordHash: "x" },
    });
    cookieValue = await tokenFor(user.id, 0);
    const copied = cookieValue;
    const response = await logout();
    expect(response.cookies.get(SUPER_SESSION_COOKIE)?.value).toBe("");
    cookieValue = copied;
    await expect(getSuperSession()).resolves.toBeNull();
  });
});
