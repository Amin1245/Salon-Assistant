import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverEnv } from "@/lib/env";
import { loginSchema } from "@/lib/auth/login-schema";
import { verifyPassword } from "@/lib/auth/password";
import { isLoginLocked, windowStart } from "@/lib/auth/rate-limit";
import {
  SUPER_SESSION_COOKIE,
  signSuperSession,
  superSessionCookieOptions,
} from "@/lib/auth/super-session";
import { auditActions, hashForAudit } from "@/lib/audit";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const { email, password } = parsed.data;
  const env = serverEnv();
  const target = hashForAudit(email, env.AUDIT_HASH_SECRET);
  const now = new Date();

  try {
    const recentFailures = await prisma.auditLog.count({
      where: {
        action: auditActions.superLoginFailure,
        target,
        createdAt: { gte: windowStart(now) },
      },
    });
    if (isLoginLocked(recentFailures)) {
      return NextResponse.json({ error: "too_many_attempts" }, { status: 429 });
    }

    const user = await prisma.superAdminUser.findUnique({ where: { email } });
    const ok = await verifyPassword(password, user?.passwordHash ?? null);

    if (!user || !ok) {
      await prisma.auditLog.create({
        data: { actor: "anonymous", action: auditActions.superLoginFailure, target },
      });
      return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
    }

    await prisma.auditLog.create({
      data: { actor: `super:${user.id}`, action: auditActions.superLoginSuccess, target },
    });

    const token = await signSuperSession(
      { userId: user.id, email: user.email, version: user.sessionVersion },
      env.SUPER_ADMIN_SESSION_SECRET,
      now,
    );
    const response = NextResponse.json({ ok: true });
    response.cookies.set(
      SUPER_SESSION_COOKIE,
      token,
      superSessionCookieOptions(process.env.NODE_ENV === "production"),
    );
    return response;
  } catch (error) {
    console.error("super login failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
