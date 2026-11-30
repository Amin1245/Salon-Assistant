import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auditActions } from "@/lib/audit";
import { getSuperSession } from "@/lib/auth/super-server";
import { SUPER_SESSION_COOKIE } from "@/lib/auth/super-session";

export async function POST() {
  const session = await getSuperSession();
  if (session) {
    await prisma.auditLog
      .create({ data: { actor: `super:${session.userId}`, action: auditActions.superLogout } })
      .catch(() => undefined);
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SUPER_SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
