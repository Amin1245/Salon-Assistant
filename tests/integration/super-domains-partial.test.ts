import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { addShopDomain, removeShopDomain } from "@/lib/domains/service";
import { DomainProviderError, type DomainProvider } from "@/lib/domains/provider";

const prisma = new PrismaClient();
const actor = "super:partial-test";

/** Hosting that accepts adds but fails on the step the test names. */
function hosting(failOn: "check" | "add" | null) {
  const onHosting = new Set<string>();
  const provider: DomainProvider = {
    async add(hostname) {
      onHosting.add(hostname); // the apex is registered before anything can fail
      if (failOn === "add") throw new DomainProviderError("provider_rate_limited");
    },
    async remove(hostname) {
      onHosting.delete(hostname);
    },
    async check() {
      if (failOn === "check") throw new DomainProviderError("provider_rate_limited");
      return { verified: true, misconfigured: true, verification: [] };
    },
  };
  return { provider, onHosting };
}

let shopId = "";

beforeEach(async () => {
  await prisma.auditLog.deleteMany({ where: { actor } });
  await prisma.shop.deleteMany({ where: { slug: "partial" } });
  shopId = (
    await prisma.shop.create({
      data: {
        name: "Partial",
        slug: "partial",
        status: "TRIAL",
        locale: "da-DK",
        currency: "DKK",
        timezone: "Europe/Copenhagen",
      },
    })
  ).id;
});

afterAll(async () => {
  await prisma.auditLog.deleteMany({ where: { actor } });
  await prisma.shop.deleteMany({ where: { slug: "partial" } });
  await prisma.$disconnect();
});

describe("database and hosting stay in step when a hosting call fails halfway", () => {
  it("records the add even when the following check fails", async () => {
    const { provider } = hosting("check");
    const domain = await addShopDomain(
      prisma,
      provider,
      actor,
      shopId,
      "mysalon.dk",
      "example.com",
    );
    expect(domain.lastError).toBe("provider_rate_limited");
    const row = await prisma.shopDomain.findUniqueOrThrow({ where: { id: domain.id } });
    expect(row.providerAddedAt).not.toBeNull();
  });

  it("removes the domain from the hosting even when the add failed halfway", async () => {
    const { provider, onHosting } = hosting("add");
    const domain = await addShopDomain(
      prisma,
      provider,
      actor,
      shopId,
      "mysalon.dk",
      "example.com",
    );
    expect(onHosting.has("mysalon.dk")).toBe(true);
    await removeShopDomain(prisma, provider, actor, shopId, domain.id);
    expect(onHosting.has("mysalon.dk")).toBe(false);
    expect(await prisma.shopDomain.count({ where: { shopId } })).toBe(0);
  });
});
