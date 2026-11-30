import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { SUPER_SESSION_COOKIE, verifySuperSession, type SuperSession } from "./super-session";

/** A valid token is not enough: the user must still exist with the same session version. */
export async function getSuperSession(): Promise<SuperSession | null> {
  const store = await cookies();
  const session = await verifySuperSession(
    store.get(SUPER_SESSION_COOKIE)?.value,
    serverEnv().SUPER_ADMIN_SESSION_SECRET,
  );
  if (!session) return null;
  const user = await prisma.superAdminUser.findUnique({
    where: { id: session.userId },
    select: { sessionVersion: true },
  });
  if (!user || user.sessionVersion !== session.version) return null;
  return session;
}

/** Server-side guard for every page under /super. */
export async function requireSuperSession(): Promise<SuperSession> {
  const session = await getSuperSession();
  if (!session) redirect("/super/login");
  return session;
}
