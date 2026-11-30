import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auditActions } from "@/lib/audit";
import { getSuperSession } from "@/lib/auth/super-server";
import { SUPER_SESSION_COOKIE } from "@/lib/auth/super-session";

export async function POST() {
  const session = await getSuperSession();
  if (session) {
    // Bumping the version revokes this token and any copy of it, not just the browser cookie.
    await prisma
      .$transaction([
        prisma.superAdminUser.update({
          where: { id: session.userId },
          data: { sessionVersion: { increment: 1 } },
        }),
        prisma.auditLog.create({
          data: { actor: `super:${session.userId}`, action: auditActions.superLogout },
        }),
      ])
      .catch(() => undefined);
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SUPER_SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
