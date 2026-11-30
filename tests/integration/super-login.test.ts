import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { SUPER_SESSION_COOKIE, verifySuperSession } from "@/lib/auth/super-session";
import { auditActions, hashForAudit } from "@/lib/audit";

// Needs a disposable Postgres (CI provides one) with migrations applied.
const SECRET = "integration-secret-".padEnd(40, "x");
process.env.PLATFORM_ROOT_DOMAIN = "example.com";
process.env.SUPER_ADMIN_SESSION_SECRET = SECRET;

const prisma = new PrismaClient();
const EMAIL = "owner@example.com";
const PASSWORD = "integration-password";

async function login(body: unknown) {
  const { POST } = await import("./route");
  return POST(
    new Request("http://example.com/api/super/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

beforeAll(async () => {
  await prisma.auditLog.deleteMany();
  await prisma.superAdminUser.deleteMany();
  await prisma.superAdminUser.create({
    data: { email: EMAIL, passwordHash: await hashPassword(PASSWORD) },
  });
});

beforeEach(async () => {
  await prisma.auditLog.deleteMany();
});

afterAll(async () => {
  await prisma.auditLog.deleteMany();
  await prisma.superAdminUser.deleteMany();
  await prisma.$disconnect();
});

describe("POST /api/super/login", () => {
  it("sets a valid session cookie for the right credentials and audits it", async () => {
    const response = await login({ email: "Owner@Example.com", password: PASSWORD });
    expect(response.status).toBe(200);
    const cookie = response.cookies.get(SUPER_SESSION_COOKIE);
    expect(cookie?.httpOnly).toBe(true);
    const session = await verifySuperSession(cookie?.value, SECRET);
    expect(session?.email).toBe(EMAIL);
    expect(await prisma.auditLog.count({ where: { action: auditActions.superLoginSuccess } })).toBe(
      1,
    );
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const wrong = await login({ email: EMAIL, password: "wrong-password" });
    const unknown = await login({ email: "nobody@example.com", password: "wrong-password" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
    expect(wrong.cookies.get(SUPER_SESSION_COOKIE)).toBeUndefined();
  });

  it("stores no plain email or password in the audit log", async () => {
    await login({ email: EMAIL, password: "wrong-password" });
    const rows = await prisma.auditLog.findMany();
    const dump = JSON.stringify(rows);
    expect(dump).not.toContain(EMAIL);
    expect(dump).not.toContain("wrong-password");
    expect(rows[0]?.target).toBe(hashForAudit(EMAIL));
  });

  it("rejects malformed input with 400", async () => {
    const response = await login({ email: "not-an-email" });
    expect(response.status).toBe(400);
  });

  it("locks the email after repeated failures, even with the right password", async () => {
    for (let i = 0; i < 5; i += 1) {
      await login({ email: EMAIL, password: "wrong-password" });
    }
    const response = await login({ email: EMAIL, password: PASSWORD });
    expect(response.status).toBe(429);
  });
});
