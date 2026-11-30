import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createShop, getShop, updateShop } from "@/lib/shops/service";

const actor = "super:concurrency-test";

async function clean() {
  await prisma.auditLog.deleteMany({ where: { actor } });
  await prisma.shop.deleteMany({ where: { slug: { startsWith: "conc-" } } });
}

describe("concurrent feature updates", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.$disconnect();
  });

  it("keeps every toggle when several land at the same time", async () => {
    const shop = await createShop(prisma, actor, { name: "Concurrency", slug: "conc-one" });
    await Promise.all([
      updateShop(prisma, actor, shop.id, { features: { sms: true } }),
      updateShop(prisma, actor, shop.id, { features: { email: true } }),
      updateShop(prisma, actor, shop.id, { features: { booking: true } }),
      updateShop(prisma, actor, shop.id, { features: { voice: true } }),
    ]);
    const after = await getShop(prisma, shop.id);
    expect(after.enabledFeatures.sort()).toEqual(["booking", "email", "sms", "voice"]);
  });
});
