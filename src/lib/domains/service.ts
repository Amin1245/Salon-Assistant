import { domainToUnicode } from "node:url";
import { Prisma, type PrismaClient, type ShopDomain } from "@prisma/client";
import { hostingDnsTargets } from "@config/hosts";
import { maxCustomDomainsPerShop } from "@config/shops";
import { auditActions } from "@/lib/audit";
import { ServiceError } from "@/lib/errors";
import { isApexDomain, parseCustomDomain } from "./hostname";
import { DomainProviderError, type DomainProvider, type VerificationRecord } from "./provider";

type Db = PrismaClient;

export type DomainStatus = "not_connected" | "needs_verification" | "waiting_for_dns" | "active";
export type DnsRecord = { type: "A" | "CNAME" | "TXT"; name: string; value: string };

export type DomainSummary = {
  id: string;
  hostname: string;
  /** The hostname as people write it (æ, ø, å instead of punycode). */
  displayName: string;
  status: DomainStatus;
  /** Records the salon adds at its DNS provider; shown until the domain is active. */
  records: DnsRecord[];
  lastCheckedAt: string | null;
  lastError: string | null;
};

function verificationOf(domain: ShopDomain): VerificationRecord[] {
  const value = domain.verification;
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const { type, domain: name, value: v } = item as Record<string, unknown>;
      if (typeof type === "string" && typeof name === "string" && typeof v === "string") {
        return [{ type, domain: name, value: v }];
      }
    }
    return [];
  });
}

export function domainStatus(domain: ShopDomain, providerConfigured: boolean): DomainStatus {
  if (!providerConfigured || !domain.providerAddedAt) return "not_connected";
  if (domain.dnsVerifiedAt && domain.tlsIssuedAt) return "active";
  if (verificationOf(domain).length > 0) return "needs_verification";
  return "waiting_for_dns";
}

export function requiredRecords(domain: ShopDomain): DnsRecord[] {
  const pointing: DnsRecord[] = isApexDomain(domain.hostname)
    ? [
        { type: "A", name: domain.hostname, value: hostingDnsTargets.apexA },
        { type: "CNAME", name: `www.${domain.hostname}`, value: hostingDnsTargets.cname },
      ]
    : [{ type: "CNAME", name: domain.hostname, value: hostingDnsTargets.cname }];
  const ownership = verificationOf(domain)
    .filter((record) => record.type === "TXT")
    .map((record): DnsRecord => ({ type: "TXT", name: record.domain, value: record.value }));
  return [...pointing, ...ownership];
}

function toSummary(domain: ShopDomain, providerConfigured: boolean): DomainSummary {
  const status = domainStatus(domain, providerConfigured);
  return {
    id: domain.id,
    hostname: domain.hostname,
    displayName: domainToUnicode(domain.hostname) || domain.hostname,
    status,
    records: status === "active" ? [] : requiredRecords(domain),
    lastCheckedAt: domain.lastCheckedAt?.toISOString() ?? null,
    lastError: domain.lastError,
  };
}

/** Hosting refusals, network failures and timeouts (all mapped by the provider). Bugs are rethrown. */
function isProviderFailure(error: unknown): error is DomainProviderError {
  return error instanceof DomainProviderError;
}

function errorCode(error: unknown): string {
  return error instanceof DomainProviderError ? error.code : "provider_error";
}

export async function listShopDomains(
  db: Db,
  provider: DomainProvider | null,
  shopId: string,
): Promise<DomainSummary[]> {
  const domains = await db.shopDomain.findMany({
    where: { shopId },
    orderBy: { createdAt: "asc" },
  });
  return domains.map((domain) => toSummary(domain, provider !== null));
}

/**
 * Saves a custom domain for a salon and registers it with the hosting. Without hosting keys the
 * domain is saved as "not connected" and registered on the first check after the keys are set.
 */
export async function addShopDomain(
  db: Db,
  provider: DomainProvider | null,
  actor: string,
  shopId: string,
  input: string,
  platformRootDomain: string,
): Promise<DomainSummary> {
  const parsed = parseCustomDomain(input, platformRootDomain);
  if (!parsed.ok) throw new ServiceError(parsed.error, 400, "Not a usable domain");
  const hostname = parsed.hostname;

  if (await db.shopDomain.findUnique({ where: { hostname }, select: { id: true } })) {
    throw new ServiceError("domain_taken", 409, "Domain already connected");
  }

  let created: ShopDomain;
  try {
    created = await db.$transaction(async (tx) => {
      // Lock the salon so two parallel adds cannot both pass the limit check.
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Shop" WHERE id = ${shopId} FOR UPDATE`;
      if (locked.length === 0) throw new ServiceError("shop_not_found", 404, "Salon not found");
      if ((await tx.shopDomain.count({ where: { shopId } })) >= maxCustomDomainsPerShop) {
        throw new ServiceError("domain_limit", 409, "Domain limit reached");
      }
      const domain = await tx.shopDomain.create({ data: { shopId, hostname } });
      await tx.auditLog.create({
        data: {
          actor,
          action: auditActions.domainAdd,
          shopId,
          target: domain.id,
          metadata: { hostname },
        },
      });
      return domain;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ServiceError("domain_taken", 409, "Domain already connected");
    }
    throw error;
  }

  if (!provider) return toSummary(created, false);
  return toSummary(await registerAndCheck(db, provider, created, new Date()), true);
}

/** Registers the domain with the hosting if needed, then reads its state and stores it. */
async function registerAndCheck(
  db: Db,
  provider: DomainProvider,
  domain: ShopDomain,
  now: Date,
): Promise<ShopDomain> {
  let current = domain;
  try {
    if (!current.providerAddedAt) {
      await provider.add(current.hostname);
      // Record it at once, so a failed check below can never leave a domain on the hosting
      // that the database thinks was never added.
      current = await db.shopDomain.update({
        where: { id: current.id },
        data: { providerAddedAt: now },
      });
    }
    const state = await provider.check(current.hostname);
    const ready = state.verified && !state.misconfigured;
    return await db.shopDomain.update({
      where: { id: current.id },
      data: {
        verification: state.verification as Prisma.InputJsonValue,
        // Vercel issues the certificate itself once ownership and DNS are right.
        dnsVerifiedAt: ready ? (current.dnsVerifiedAt ?? now) : null,
        tlsIssuedAt: ready ? (current.tlsIssuedAt ?? now) : null,
        lastCheckedAt: now,
        lastError: null,
      },
    });
  } catch (error) {
    if (!isProviderFailure(error)) throw error;
    return db.shopDomain.update({
      where: { id: current.id },
      data: { lastCheckedAt: now, lastError: errorCode(error) },
    });
  }
}

async function findOwned(db: Db, shopId: string, domainId: string): Promise<ShopDomain> {
  const domain = await db.shopDomain.findFirst({ where: { id: domainId, shopId } });
  if (!domain) throw new ServiceError("domain_not_found", 404, "Domain not found");
  return domain;
}

export async function checkShopDomain(
  db: Db,
  provider: DomainProvider | null,
  shopId: string,
  domainId: string,
  now: Date = new Date(),
): Promise<DomainSummary> {
  const domain = await findOwned(db, shopId, domainId);
  if (!provider) throw new ServiceError("hosting_not_connected", 503, "Hosting keys are not set");
  return toSummary(await registerAndCheck(db, provider, domain, now), true);
}

export async function removeShopDomain(
  db: Db,
  provider: DomainProvider | null,
  actor: string,
  shopId: string,
  domainId: string,
): Promise<void> {
  const domain = await findOwned(db, shopId, domainId);
  // With hosting keys set, always ask the hosting to remove it (404 is fine): an add that failed
  // halfway may have registered the domain there without the database knowing.
  if (!provider && domain.providerAddedAt) {
    throw new ServiceError("hosting_not_connected", 503, "Hosting keys are not set");
  }
  if (provider) {
    try {
      await provider.remove(domain.hostname);
    } catch (error) {
      if (!isProviderFailure(error)) throw error;
      throw new ServiceError(errorCode(error), 502, "The hosting refused to remove the domain");
    }
  }
  await db.$transaction([
    db.shopDomain.delete({ where: { id: domain.id } }),
    db.auditLog.create({
      data: {
        actor,
        action: auditActions.domainRemove,
        shopId,
        target: domain.id,
        metadata: { hostname: domain.hostname },
      },
    }),
  ]);
}

/** Errors that will fail the same way for every domain, so the job stops instead of retrying. */
const stopCodes: ReadonlySet<string> = new Set(["provider_auth", "provider_rate_limited"]);

/**
 * Daily job: re-checks domains that are not active yet, and active ones not checked for about a
 * day, so a salon that breaks its DNS shows up. Bounded by count and by time so the function
 * finishes inside its limit, and stops early on errors that would repeat for every domain.
 */
export async function recheckDomains(
  db: Db,
  provider: DomainProvider,
  now: Date = new Date(),
  { limit = 25, budgetMs = 45_000, clock = () => Date.now() } = {},
): Promise<{ checked: number; active: number; stoppedBy?: string }> {
  // 20 h, not 24 h: a daily cron can fire anywhere in its hour, and must not skip a day.
  const due = new Date(now.getTime() - 20 * 3_600_000);
  const domains = await db.shopDomain.findMany({
    where: { OR: [{ tlsIssuedAt: null }, { lastCheckedAt: null }, { lastCheckedAt: { lt: due } }] },
    orderBy: [{ lastCheckedAt: { sort: "asc", nulls: "first" } }],
    take: limit,
  });
  const started = clock();
  let checked = 0;
  let active = 0;
  for (const domain of domains) {
    if (clock() - started > budgetMs) return { checked, active, stoppedBy: "time_budget" };
    const updated = await registerAndCheck(db, provider, domain, now);
    checked += 1;
    if (domainStatus(updated, true) === "active") active += 1;
    if (updated.lastError && stopCodes.has(updated.lastError)) {
      return { checked, active, stoppedBy: updated.lastError };
    }
  }
  return { checked, active };
}
