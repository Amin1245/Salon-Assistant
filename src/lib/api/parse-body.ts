import type { z } from "zod";
import { ServiceError } from "@/lib/errors";

/** Parses a JSON body with a zod schema; throws a 400 ServiceError listing the bad fields. */
export async function parseBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  const body: unknown = await request.json().catch(() => undefined);
  const result = schema.safeParse(body);
  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((issue) => issue.path.join(".") || "body"))];
    throw new ServiceError("invalid_request", 400, `Invalid fields: ${fields.join(", ")}`);
  }
  return result.data;
}
