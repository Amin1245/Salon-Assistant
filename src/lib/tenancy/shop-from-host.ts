import type { PrismaClient } from "@prisma/client";
import { resolveHost } from "./resolve-host";

/**
 * The shop a public request is for, from its Host header: a platform subdomain, or a custom
 * domain that has passed the DNS check (an unverified domain never serves a shop).
 * Returns the shop id, or null. Status and features are checked by the caller.
 */
export async function shopIdFromHost(
  db: PrismaClient,
  rawHost: string | null,
  platformRootDomain: string,
): Promise<string | null> {
  const resolved = resolveHost(rawHost, platformRootDomain);
  if (resolved.type === "subdomain") {
    const shop = await db.shop.findUnique({ where: { slug: resolved.key }, select: { id: true } });
    return shop?.id ?? null;
  }
  if (resolved.type === "custom") {
    const domain = await db.shopDomain.findFirst({
      where: { hostname: resolved.key, dnsVerifiedAt: { not: null } },
      select: { shopId: true },
    });
    return domain?.shopId ?? null;
  }
  return null;
}
