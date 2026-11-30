import { NextResponse } from "next/server";
import type { z } from "zod";
import { ServiceError } from "@/lib/errors";
import { getSuperSession } from "@/lib/auth/super-server";
import type { SuperSession } from "@/lib/auth/super-session";

type Handler<C> = (request: Request, session: SuperSession, context: C) => Promise<Response>;

/** Wraps a /api/super route: requires a valid super session and maps errors to JSON. */
export function superRoute<C = unknown>(handler: Handler<C>) {
  return async (request: Request, context: C): Promise<Response> => {
    try {
      const session = await getSuperSession();
      if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
      return await handler(request, session, context);
    } catch (error) {
      if (error instanceof ServiceError) {
        return NextResponse.json(
          { error: error.code, message: error.message },
          { status: error.status },
        );
      }
      console.error("super api error", error instanceof Error ? error.name : "unknown");
      return NextResponse.json({ error: "server_error" }, { status: 500 });
    }
  };
}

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

export const actorOf = (session: SuperSession) => `super:${session.userId}`;
