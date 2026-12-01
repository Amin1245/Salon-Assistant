import bcrypt from "bcryptjs";

const COST = 12;

/** A real bcrypt hash of a random string, used so unknown emails take as long as known ones. */
const DUMMY_HASH = "$2b$12$uYeB8LWvUXmnnbn5hur8u.lddCKdsZAIvG8EXoUDig6rDBdPQIbv6";

export const MIN_PASSWORD_LENGTH = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

/** Compares against the stored hash, or against a dummy hash when there is no user. */
export async function verifyPassword(plain: string, hash: string | null): Promise<boolean> {
  const ok = await bcrypt.compare(plain, hash ?? DUMMY_HASH);
  return hash !== null && ok;
}
