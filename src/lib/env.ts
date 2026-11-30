import { z } from "zod";

const hostname = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/,
    {
      message: "must be a bare hostname such as example.com",
    },
  );

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1),
  PLATFORM_ROOT_DOMAIN: hostname,
  SUPER_ADMIN_SESSION_SECRET: z.string().min(32, "must be at least 32 characters"),
  AUDIT_HASH_SECRET: z.string().min(32, "must be at least 32 characters"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/** Validates the given environment and throws one clear error listing every problem. */
export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid server environment: ${problems}`);
  }
  return result.data;
}

let cached: ServerEnv | undefined;

/** Server environment, validated once per process. */
export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
