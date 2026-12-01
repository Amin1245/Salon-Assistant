import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { maxCustomDomainsPerShop } from "@config/shops";
import { addShopDomain } from "@/lib/domains/service";

const prisma = new PrismaClient();
const actor = "super:limit-race-test";
let shopId = "";

beforeEach(async () => {
  await prisma.auditLog.deleteMany({ where: { actor } });
  await prisma.shop.deleteMany({ where: { slug: "limitrace" } });
  shopId = (
    await prisma.shop.create({
      data: {
        name: "Race",
        slug: "limitrace",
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
  await prisma.shop.deleteMany({ where: { slug: "limitrace" } });
  await prisma.$disconnect();
});

describe("domain limit under parallel adds", () => {
  it("never lets a salon go over its limit", async () => {
    const attempts = Array.from({ length: maxCustomDomainsPerShop + 3 }, (_, i) =>
      addShopDomain(prisma, null, actor, shopId, `race${i}.dk`, "example.com").then(
        () => "ok",
        (error: { code?: string }) => error.code,
      ),
    );
    const results = await Promise.all(attempts);
    expect(results.filter((r) => r === "ok")).toHaveLength(maxCustomDomainsPerShop);
    expect(results.filter((r) => r === "domain_limit")).toHaveLength(3);
    expect(await prisma.shopDomain.count({ where: { shopId } })).toBe(maxCustomDomainsPerShop);
  });
});
