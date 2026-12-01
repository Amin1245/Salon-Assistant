import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverEnv } from "@/lib/env";
import { ServiceError } from "@/lib/errors";
import { shopIdFromHost } from "@/lib/tenancy/shop-from-host";

type Handler = (request: Request, shopId: string) => Promise<Response>;

/**
 * Wraps a public salon-site route: finds the salon from the Host header (never from the body
 * or query), maps errors to JSON, and never caches. Feature and status checks are in the service.
 */
export function siteRoute(handler: Handler) {
  return async (request: Request): Promise<Response> => {
    try {
      const shopId = await shopIdFromHost(
        prisma,
        request.headers.get("host"),
        serverEnv().PLATFORM_ROOT_DOMAIN,
      );
      if (!shopId) return NextResponse.json({ error: "shop_not_found" }, { status: 404 });
      const response = await handler(request, shopId);
      response.headers.set("cache-control", "no-store");
      return response;
    } catch (error) {
      if (error instanceof ServiceError) {
        return NextResponse.json({ error: error.code }, { status: error.status });
      }
      console.error("site api error", error instanceof Error ? error.name : "unknown");
      return NextResponse.json({ error: "server_error" }, { status: 500 });
    }
  };
}
