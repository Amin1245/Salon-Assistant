import { describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import {
  SUPER_SESSION_TTL_SECONDS,
  signSuperSession,
  superSessionCookieOptions,
  verifySuperSession,
} from "./super-session";

const SECRET = "s".repeat(40);
const session = { userId: "user_1", email: "owner@example.com", version: 3 };

describe("super session tokens", () => {
  it("round-trips a valid session", async () => {
    const token = await signSuperSession(session, SECRET);
    await expect(verifySuperSession(token, SECRET)).resolves.toEqual(session);
  });

  it("rejects a token signed with another secret", async () => {
    const token = await signSuperSession(session, "x".repeat(40));
    await expect(verifySuperSession(token, SECRET)).resolves.toBeNull();
  });

  it("rejects a tampered token", async () => {
    const token = await signSuperSession(session, SECRET);
    const [header, , signature] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "attacker", email: "a@b.c" })).toString(
      "base64url",
    );
    await expect(
      verifySuperSession(`${header}.${forged}.${signature}`, SECRET),
    ).resolves.toBeNull();
  });

  it("rejects an expired token", async () => {
    const issued = new Date("2026-01-01T00:00:00Z");
    const token = await signSuperSession(session, SECRET, issued);
    const later = new Date(issued.getTime() + (SUPER_SESSION_TTL_SECONDS + 1) * 1000);
    await expect(verifySuperSession(token, SECRET, later)).resolves.toBeNull();
  });

  it("rejects a token meant for another audience, such as a salon admin session", async () => {
    const salonToken = await new SignJWT({ email: "salon@example.com" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("salon_admin")
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));
    await expect(verifySuperSession(salonToken, SECRET)).resolves.toBeNull();
  });

  it("rejects a token without a session version", async () => {
    const noVersion = await new SignJWT({ email: "owner@example.com" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_1")
      .setAudience("super-admin")
      .setIssuer("salon-assistant")
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));
    await expect(verifySuperSession(noVersion, SECRET)).resolves.toBeNull();
  });

  it("returns null for missing or garbage tokens", async () => {
    await expect(verifySuperSession(undefined, SECRET)).resolves.toBeNull();
    await expect(verifySuperSession("not-a-jwt", SECRET)).resolves.toBeNull();
  });

  it("refuses a short secret when signing", async () => {
    await expect(signSuperSession(session, "short")).rejects.toThrow();
  });

  it("sets a strict HttpOnly cookie that is Secure in production", () => {
    expect(superSessionCookieOptions(true)).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      maxAge: SUPER_SESSION_TTL_SECONDS,
    });
    expect(superSessionCookieOptions(false).secure).toBe(false);
  });
});
