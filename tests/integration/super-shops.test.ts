import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { SUPER_SESSION_COOKIE, signSuperSession } from "@/lib/auth/super-session";
import { ServiceError } from "@/lib/errors";

let cookieValue: string | undefined;
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === SUPER_SESSION_COOKIE && cookieValue ? { value: cookieValue } : undefined,
  }),
}));

const prisma = new PrismaClient();
const SECRET = process.env.SUPER_ADMIN_SESSION_SECRET ?? "";

const shopsRoute = await import("@/app/api/super/shops/route");
const shopRoute = await import("@/app/api/super/shops/[id]/route");
const plansRoute = await import("@/app/api/super/plans/route");
const { requireShopFeature } = await import("@/lib/shops/service");

let adminId = "";

function json(method: string, body?: unknown) {
  return new Request("http://example.com/api/super/x", {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

async function createShop(body: Record<string, unknown>) {
  return shopsRoute.POST(json("POST", body), undefined);
}

async function resetDb() {
  await prisma.auditLog.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.shopDomain.deleteMany();
  await prisma.shop.deleteMany();
  await prisma.plan.deleteMany();
}

beforeAll(async () => {
  await resetDb();
  await prisma.superAdminUser.deleteMany();
  const admin = await prisma.superAdminUser.create({
    data: { email: "owner@example.com", passwordHash: "x" },
  });
  adminId = admin.id;
});

beforeEach(async () => {
  await resetDb();
  cookieValue = await signSuperSession(
    { userId: adminId, email: "owner@example.com", version: 0 },
    SECRET,
  );
});

afterAll(async () => {
  await resetDb();
  await prisma.superAdminUser.deleteMany();
  await prisma.$disconnect();
});

describe("auth", () => {
  it("rejects every super API without a session and writes nothing", async () => {
    cookieValue = undefined;
    expect((await shopsRoute.GET(json("GET"), undefined)).status).toBe(401);
    expect((await createShop({ name: "Salon One", slug: "salon-one" })).status).toBe(401);
    expect((await shopRoute.PATCH(json("PATCH", { status: "PAUSED" }), ctx("x"))).status).toBe(401);
    expect(
      (
        await plansRoute.POST(
          json("POST", { name: "Basic", priceMinor: 1, currency: "DKK" }),
          undefined,
        )
      ).status,
    ).toBe(401);
    expect(await prisma.shop.count()).toBe(0);
    expect(await prisma.auditLog.count()).toBe(0);
  });
});

describe("salons", () => {
  it("creates a salon with market defaults, a trial and an audit row", async () => {
    const response = await createShop({ name: "Frisør Østerbro", slug: "Frisoer-Oesterbro" });
    expect(response.status).toBe(201);
    const { shop } = await response.json();
    expect(shop).toMatchObject({
      slug: "frisoer-oesterbro",
      name: "Frisør Østerbro",
      status: "TRIAL",
    });
    expect(shop.trialEndsOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const row = await prisma.shop.findUniqueOrThrow({ where: { id: shop.id } });
    expect(row).toMatchObject({ locale: "da-DK", currency: "DKK", timezone: "Europe/Copenhagen" });
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { shopId: shop.id } });
    expect(audit).toMatchObject({ action: "shop.create", actor: `super:${adminId}` });
  });

  it("lists created salons", async () => {
    await createShop({ name: "Salon One", slug: "salon-one" });
    await createShop({ name: "Salon Two", slug: "salon-two" });
    const { shops } = await (await shopsRoute.GET(json("GET"), undefined)).json();
    expect(shops.map((s: { slug: string }) => s.slug).sort()).toEqual(["salon-one", "salon-two"]);
  });

  it.each([
    [{ name: "Salon", slug: "admin" }, 400],
    [{ name: "Salon", slug: "bad_slug" }, 400],
    [{ name: "Salon", slug: "-x" }, 400],
    [{ name: "S", slug: "ok-slug" }, 400],
    [{ name: "Salon", slug: "ok-slug", trialEndsOn: "2020-01-01" }, 400],
    [{ name: "Salon", slug: "ok-slug", planId: "missing" }, 400],
    [{ name: "Salon", slug: "ok-slug", features: { teleport: true } }, 400],
  ])("rejects %j with %i and writes nothing", async (body, status) => {
    expect((await createShop(body)).status).toBe(status);
    expect(await prisma.shop.count()).toBe(0);
    expect(await prisma.auditLog.count()).toBe(0);
  });

  it("refuses a duplicate slug with 409", async () => {
    await createShop({ name: "Salon One", slug: "salon-one" });
    expect((await createShop({ name: "Other", slug: "salon-one" })).status).toBe(409);
    expect(await prisma.shop.count()).toBe(1);
  });

  it("returns 404 for an unknown salon", async () => {
    expect((await shopRoute.GET(json("GET"), ctx("missing"))).status).toBe(404);
    expect(
      (await shopRoute.PATCH(json("PATCH", { status: "PAUSED" }), ctx("missing"))).status,
    ).toBe(404);
  });
});

describe("feature flags", () => {
  it("a toggle takes effect on the server guard immediately", async () => {
    const { shop } = await (await createShop({ name: "Salon One", slug: "salon-one" })).json();
    await expect(requireShopFeature(prisma, shop.id, "booking")).rejects.toMatchObject({
      code: "feature_disabled",
      status: 403,
    });

    const on = await shopRoute.PATCH(json("PATCH", { features: { booking: true } }), ctx(shop.id));
    expect((await on.json()).shop.features.booking).toBe(true);
    await expect(requireShopFeature(prisma, shop.id, "booking")).resolves.toMatchObject({
      id: shop.id,
    });

    await shopRoute.PATCH(json("PATCH", { features: { booking: false } }), ctx(shop.id));
    await expect(requireShopFeature(prisma, shop.id, "booking")).rejects.toBeInstanceOf(
      ServiceError,
    );
  });

  it("only changes the features named in the patch", async () => {
    const { shop } = await (
      await createShop({
        name: "Salon One",
        slug: "salon-one",
        features: { sms: true, email: true },
      })
    ).json();
    const { shop: updated } = await (
      await shopRoute.PATCH(json("PATCH", { features: { email: false } }), ctx(shop.id))
    ).json();
    expect(updated.features).toMatchObject({ sms: true, email: false, booking: false });
  });

  it("rejects unknown feature keys and non-boolean values", async () => {
    const { shop } = await (await createShop({ name: "Salon One", slug: "salon-one" })).json();
    for (const features of [{ teleport: true }, { booking: "yes" }]) {
      expect((await shopRoute.PATCH(json("PATCH", { features }), ctx(shop.id))).status).toBe(400);
    }
  });

  it("a paused salon fails the guard even with the feature on, and works again after resume", async () => {
    const { shop } = await (
      await createShop({ name: "Salon One", slug: "salon-one", features: { booking: true } })
    ).json();
    await shopRoute.PATCH(json("PATCH", { status: "PAUSED" }), ctx(shop.id));
    await expect(requireShopFeature(prisma, shop.id, "booking")).rejects.toMatchObject({
      code: "shop_inactive",
    });
    await shopRoute.PATCH(json("PATCH", { status: "ACTIVE" }), ctx(shop.id));
    await expect(requireShopFeature(prisma, shop.id, "booking")).resolves.toBeTruthy();
  });

  it("writes before/after values to the audit log", async () => {
    const { shop } = await (await createShop({ name: "Salon One", slug: "salon-one" })).json();
    await shopRoute.PATCH(json("PATCH", { features: { voice: true } }), ctx(shop.id));
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "shop.update" } });
    expect(audit.metadata).toMatchObject({
      before: { features: { voice: false } },
      after: { features: { voice: true } },
    });
  });
});

describe("plans", () => {
  it("creates a plan in øre and starts a new salon with the plan's features", async () => {
    const created = await plansRoute.POST(
      json("POST", {
        name: "Pilot",
        priceMinor: 29900,
        currency: "dkk",
        features: { booking: true, sms: true },
      }),
      undefined,
    );
    expect(created.status).toBe(201);
    const { plan } = await created.json();
    const { plans } = await (await plansRoute.GET(json("GET"), undefined)).json();
    expect(plans[0]).toMatchObject({ name: "Pilot", priceMinor: 29900, currency: "DKK" });

    const { shop } = await (
      await createShop({ name: "Salon One", slug: "salon-one", planId: plan.id })
    ).json();
    expect(shop.plan).toEqual({ id: plan.id, name: "Pilot" });
    expect(shop.features).toMatchObject({ booking: true, sms: true, voice: false });
  });

  it.each([
    [{ name: "Bad", priceMinor: 299.5, currency: "DKK" }],
    [{ name: "Bad", priceMinor: -1, currency: "DKK" }],
    [{ name: "Bad", priceMinor: 100, currency: "KRONER" }],
  ])("rejects %j", async (body) => {
    expect((await plansRoute.POST(json("POST", body), undefined)).status).toBe(400);
  });

  it("refuses a duplicate plan name", async () => {
    const body = { name: "Pilot", priceMinor: 0, currency: "DKK" };
    await plansRoute.POST(json("POST", body), undefined);
    expect((await plansRoute.POST(json("POST", body), undefined)).status).toBe(409);
  });

  it("changing the plan and trial end date is stored and shown", async () => {
    const { plan: a } = await (
      await plansRoute.POST(
        json("POST", { name: "Plan A", priceMinor: 0, currency: "DKK" }),
        undefined,
      )
    ).json();
    const { plan: b } = await (
      await plansRoute.POST(
        json("POST", { name: "Plan B", priceMinor: 100, currency: "DKK" }),
        undefined,
      )
    ).json();
    const { shop } = await (
      await createShop({ name: "Salon One", slug: "salon-one", planId: a.id })
    ).json();
    const nextYear = `${new Date().getUTCFullYear() + 1}-06-30`;
    const { shop: updated } = await (
      await shopRoute.PATCH(json("PATCH", { planId: b.id, trialEndsOn: nextYear }), ctx(shop.id))
    ).json();
    expect(updated.plan).toEqual({ id: b.id, name: "Plan B" });
    expect(updated.trialEndsOn).toBe(nextYear);
    expect(await prisma.subscription.count({ where: { shopId: shop.id } })).toBe(2);
  });
});
