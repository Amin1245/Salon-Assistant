import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createPlan, createShop, updateShop } from "@/lib/shops/service";

const actor = "super:subscription-status-test";
let planId = "";

async function clean() {
  await prisma.auditLog.deleteMany({ where: { actor } });
  await prisma.shop.deleteMany({ where: { slug: { startsWith: "substat-" } } });
}

async function latestSubscriptionStatus(shopId: string) {
  const subscription = await prisma.subscription.findFirst({
    where: { shopId },
    orderBy: { createdAt: "desc" },
  });
  return subscription?.status;
}

describe("subscription status follows the salon status", () => {
  beforeAll(async () => {
    await prisma.plan.deleteMany({ where: { name: "Substat plan" } });
    planId = (
      await createPlan(prisma, actor, { name: "Substat plan", priceMinor: 10000, currency: "DKK" })
    ).id;
  });
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.plan.deleteMany({ where: { name: "Substat plan" } });
    await prisma.$disconnect();
  });

  it("moves TRIAL -> ACTIVE -> PAUSED -> ACTIVE on the current subscription", async () => {
    const shop = await createShop(prisma, actor, { name: "Substat", slug: "substat-one", planId });
    expect(await latestSubscriptionStatus(shop.id)).toBe("TRIAL");

    await updateShop(prisma, actor, shop.id, { status: "ACTIVE" });
    expect(await latestSubscriptionStatus(shop.id)).toBe("ACTIVE");

    await updateShop(prisma, actor, shop.id, { status: "PAUSED" });
    expect(await latestSubscriptionStatus(shop.id)).toBe("PAUSED");

    await updateShop(prisma, actor, shop.id, { status: "SUSPENDED" });
    expect(await latestSubscriptionStatus(shop.id)).toBe("PAUSED");

    await updateShop(prisma, actor, shop.id, { status: "ACTIVE" });
    expect(await latestSubscriptionStatus(shop.id)).toBe("ACTIVE");
    expect(await prisma.subscription.count({ where: { shopId: shop.id } })).toBe(1);
  });
});
