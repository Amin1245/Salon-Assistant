import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Vercel Cron calls with "Authorization: Bearer <CRON_SECRET>". Compares in constant time.
 * Returns false when the secret is missing or shorter than 32 characters, so an unset
 * secret can never open the route.
 */
export function isCronAuthorized(
  authorization: string | null,
  secret: string | undefined,
): boolean {
  if (!secret || secret.length < 32 || !authorization) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(authorization), digest(`Bearer ${secret}`));
}
