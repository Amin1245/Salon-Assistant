import { z } from "zod";
import { MIN_PASSWORD_LENGTH } from "../src/lib/auth/password";

const seedSchema = z.object({
  SEED_SUPER_ADMIN_EMAIL: z.string().trim().toLowerCase().email(),
  SEED_SUPER_ADMIN_PASSWORD: z.string().min(MIN_PASSWORD_LENGTH),
});

/** Reads the super admin seed from env. There are no defaults: missing or weak values fail. */
export function parseSeedInput(env: Record<string, string | undefined>) {
  const result = seedSchema.safeParse(env);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Seed aborted, invalid or missing: ${fields}`);
  }
  return {
    email: result.data.SEED_SUPER_ADMIN_EMAIL,
    password: result.data.SEED_SUPER_ADMIN_PASSWORD,
  };
}
