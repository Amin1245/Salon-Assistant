import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { recheckDomains } from "@/lib/domains/service";
import { DomainProviderError, type DomainProvider } from "@/lib/domains/provider";

const prisma = new PrismaClient();
const now = new Date("2026-12-02T05:30:00Z");
let shopId = "";

function provider(fail?: DomainProviderError) {
  const checks: string[] = [];
  const impl: DomainProvider = {
    async add() {},
    async remove() {},
    async check(hostname) {
      checks.push(hostname);
      if (fail) throw fail;
      return { verified: true, misconfigured: false, verification: [] };
    },
  };
  return { impl, checks };
}

async function domain(hostname: string, lastCheckedAt: Date | null, active: boolean) {
  await prisma.shopDomain.create({
    data: {
      shopId,
      hostname,
      providerAddedAt: new Date("2026-11-01T00:00:00Z"),
      lastCheckedAt,
      dnsVerifiedAt: active ? new Date("2026-11-01T00:00:00Z") : null,
      tlsIssuedAt: active ? new Date("2026-11-01T00:00:00Z") : null,
    },
  });
}

beforeEach(async () => {
  await prisma.shop.deleteMany({ where: { slug: "cronlimits" } });
  shopId = (
    await prisma.shop.create({
      data: {
        name: "Cron",
        slug: "cronlimits",
        status: "ACTIVE",
        locale: "da-DK",
        currency: "DKK",
        timezone: "Europe/Copenhagen",
      },
    })
  ).id;
});

afterAll(async () => {
  await prisma.shop.deleteMany({ where: { slug: "cronlimits" } });
  await prisma.$disconnect();
});

describe("daily re-check", () => {
  it("re-checks an active domain checked 23 hours ago, but not one checked an hour ago", async () => {
    await domain("old.dk", new Date(now.getTime() - 23 * 3_600_000), true);
    await domain("fresh.dk", new Date(now.getTime() - 3_600_000), true);
    const { impl, checks } = provider();
    expect(await recheckDomains(prisma, impl, now)).toEqual({ checked: 1, active: 1 });
    expect(checks).toEqual(["old.dk"]);
  });

  it("stops at the first auth or rate-limit error instead of failing every domain", async () => {
    await domain("a.dk", null, false);
    await domain("b.dk", null, false);
    const { impl, checks } = provider(new DomainProviderError("provider_auth"));
    expect(await recheckDomains(prisma, impl, now)).toEqual({
      checked: 1,
      active: 0,
      stoppedBy: "provider_auth",
    });
    expect(checks).toHaveLength(1);
  });

  it("stops when its time budget is used up", async () => {
    await domain("a.dk", null, false);
    await domain("b.dk", null, false);
    let fakeTime = 0;
    const { impl } = provider();
    const clock = () => {
      fakeTime += 30_000;
      return fakeTime;
    };
    const result = await recheckDomains(prisma, impl, now, { budgetMs: 45_000, clock });
    expect(result).toEqual({ checked: 1, active: 1, stoppedBy: "time_budget" });
  });
});
