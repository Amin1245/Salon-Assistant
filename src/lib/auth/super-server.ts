import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverEnv } from "@/lib/env";
import { SUPER_SESSION_COOKIE, verifySuperSession, type SuperSession } from "./super-session";

export async function getSuperSession(): Promise<SuperSession | null> {
  const store = await cookies();
  return verifySuperSession(
    store.get(SUPER_SESSION_COOKIE)?.value,
    serverEnv().SUPER_ADMIN_SESSION_SECRET,
  );
}

/** Server-side guard for every page under /super. */
export async function requireSuperSession(): Promise<SuperSession> {
  const session = await getSuperSession();
  if (!session) redirect("/super/login");
  return session;
}
