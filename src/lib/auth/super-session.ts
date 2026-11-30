import { SignJWT, jwtVerify } from "jose";

export const SUPER_SESSION_COOKIE = "sa_super_session";
export const SUPER_SESSION_TTL_SECONDS = 60 * 60 * 8;
const AUDIENCE = "super-admin";
const ISSUER = "salon-assistant";

export type SuperSession = { userId: string; email: string; version: number };

function key(secret: string): Uint8Array {
  if (secret.length < 32) throw new Error("Session secret must be at least 32 characters");
  return new TextEncoder().encode(secret);
}

export async function signSuperSession(
  session: SuperSession,
  secret: string,
  now: Date = new Date(),
): Promise<string> {
  const iat = Math.floor(now.getTime() / 1000);
  return new SignJWT({ email: session.email, ver: session.version })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.userId)
    .setAudience(AUDIENCE)
    .setIssuer(ISSUER)
    .setIssuedAt(iat)
    .setExpirationTime(iat + SUPER_SESSION_TTL_SECONDS)
    .sign(key(secret));
}

/** Returns the session, or null for a missing, tampered, expired or foreign token. Never throws. */
export async function verifySuperSession(
  token: string | undefined | null,
  secret: string,
  now: Date = new Date(),
): Promise<SuperSession | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      algorithms: ["HS256"],
      audience: AUDIENCE,
      issuer: ISSUER,
      currentDate: now,
    });
    const { sub, email, ver } = payload;
    if (typeof sub !== "string" || typeof email !== "string") return null;
    if (typeof ver !== "number" || !Number.isInteger(ver)) return null;
    return { userId: sub, email, version: ver };
  } catch {
    return null;
  }
}

export function superSessionCookieOptions(production: boolean) {
  return {
    httpOnly: true,
    secure: production,
    sameSite: "strict" as const,
    path: "/",
    maxAge: SUPER_SESSION_TTL_SECONDS,
  };
}
