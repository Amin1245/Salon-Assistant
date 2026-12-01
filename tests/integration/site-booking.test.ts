import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { createService, createStaff, setOpeningHours } from "@/lib/booking/service";

const prisma = new PrismaClient();
const servicesRoute = await import("@/app/api/site/services/route");
const availabilityRoute = await import("@/app/api/site/availability/route");
const bookingsRoute = await import("@/app/api/site/bookings/route");
const cancelRoute = await import("@/app/api/site/bookings/cancel/route");

// Monday 2026-12-07, 07:00 in Copenhagen (UTC+1). Only Date is faked; timers stay real.
const NOW = new Date("2026-12-07T06:00:00Z");
const HOST = "salon.example.com";
let shopId = "";
let serviceId = "";
let staffA = "";
let staffB = "";

const get = (path: string, host = HOST) =>
  new Request(`http://${host}${path}`, { headers: { host } });
const post = (path: string, body: unknown, host = HOST) =>
  new Request(`http://${host}${path}`, {
    method: "POST",
    headers: { host, "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const booking = (overrides: Record<string, unknown> = {}) => ({
  serviceId,
  staffId: null,
  startsAt: "2026-12-07T09:00:00+01:00",
  customerName: "Test Kunde",
  customerPhone: "12345678",
  language: "da",
  ...overrides,
});
const book = async (overrides: Record<string, unknown> = {}, host = HOST) =>
  bookingsRoute.POST(post("/api/site/bookings", booking(overrides), host));

async function resetDb() {
  await prisma.booking.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.shopDomain.deleteMany();
  await prisma.shop.deleteMany();
}

async function makeShop(slug: string, features: Record<string, boolean> = { booking: true }) {
  const shop = await prisma.shop.create({
    data: {
      name: slug,
      slug,
      status: "ACTIVE",
      features,
      locale: "da-DK",
      currency: "DKK",
      timezone: "Europe/Copenhagen",
    },
  });
  await setOpeningHours(
    prisma,
    shop.id,
    [1, 2, 3, 4, 5].map((weekday) => ({ weekday, opensMin: 9 * 60, closesMin: 17 * 60 })),
  );
  return shop.id;
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  await resetDb();
  shopId = await makeShop("salon");
  serviceId = (
    await createService(prisma, shopId, {
      nameDa: "Herreklip",
      nameEn: "Men's cut",
      durationMin: 30,
      priceMinor: 29900,
    })
  ).id;
  staffA = (await createStaff(prisma, shopId, "Ali", [serviceId])).id;
  staffB = (await createStaff(prisma, shopId, "Bo", [serviceId])).id;
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe("which salon a request is for", () => {
  it("answers 404 for unknown hosts, the platform host and unverified custom domains", async () => {
    for (const host of ["nobody.example.com", "example.com", "mysalon.dk"]) {
      expect((await servicesRoute.GET(get("/api/site/services", host))).status).toBe(404);
    }
    await prisma.shopDomain.create({ data: { shopId, hostname: "mysalon.dk" } });
    expect((await servicesRoute.GET(get("/api/site/services", "mysalon.dk"))).status).toBe(404);
  });

  it("serves a custom domain once its DNS is verified", async () => {
    await prisma.shopDomain.create({
      data: { shopId, hostname: "mysalon.dk", dnsVerifiedAt: NOW },
    });
    const response = await servicesRoute.GET(get("/api/site/services", "www.mysalon.dk"));
    expect(response.status).toBe(200);
    expect((await response.json()).services).toHaveLength(1);
  });

  it("closes booking when the feature is off or the salon is paused", async () => {
    await prisma.shop.update({ where: { id: shopId }, data: { features: { booking: false } } });
    let response = await servicesRoute.GET(get("/api/site/services"));
    expect([response.status, (await response.json()).error]).toEqual([403, "feature_disabled"]);
    expect((await book()).status).toBe(403);

    await prisma.shop.update({
      where: { id: shopId },
      data: { features: { booking: true }, status: "PAUSED" },
    });
    response = await availabilityRoute.GET(
      get(`/api/site/availability?serviceId=${serviceId}&date=2026-12-07`),
    );
    expect([response.status, (await response.json()).error]).toEqual([403, "shop_inactive"]);
  });
});

describe("services and availability", () => {
  it("lists active services with the staff who offer them", async () => {
    await createService(prisma, shopId, {
      nameDa: "Uden personale",
      nameEn: "No staff",
      durationMin: 30,
      priceMinor: 100,
    });
    const { services } = await (await servicesRoute.GET(get("/api/site/services"))).json();
    expect(services).toEqual([
      {
        id: serviceId,
        name: { da: "Herreklip", en: "Men's cut" },
        durationMin: 30,
        priceMinor: 29900,
        currency: "DKK",
        staff: [
          { id: staffA, name: "Ali" },
          { id: staffB, name: "Bo" },
        ],
      },
    ]);
  });

  it("offers every 15 minutes inside opening hours, in local time", async () => {
    const response = await availabilityRoute.GET(
      get(`/api/site/availability?serviceId=${serviceId}&date=2026-12-07`),
    );
    const { slots } = await response.json();
    expect(slots).toHaveLength(31); // 09:00 ... 16:30
    expect(slots[0]).toEqual({ startsAt: "2026-12-07T08:00:00.000Z", staffIds: [staffA, staffB] });
    expect(slots.at(-1).startsAt).toBe("2026-12-07T15:30:00.000Z");
  });

  it("refuses dates in the past or too far ahead, and bad queries", async () => {
    for (const date of ["2026-12-06", "2027-03-01", "2026-02-30"]) {
      const response = await availabilityRoute.GET(
        get(`/api/site/availability?serviceId=${serviceId}&date=${date}`),
      );
      expect(response.status).toBe(400);
    }
  });

  it("does not let one salon's host read another salon's service", async () => {
    const otherShop = await makeShop("other");
    const otherService = await createService(prisma, otherShop, {
      nameDa: "X",
      nameEn: "X",
      durationMin: 30,
      priceMinor: 1,
    });
    await createStaff(prisma, otherShop, "Y", [otherService.id]);
    const response = await availabilityRoute.GET(
      get(`/api/site/availability?serviceId=${otherService.id}&date=2026-12-07`),
    );
    expect([response.status, (await response.json()).error]).toEqual([404, "service_not_found"]);
    expect((await book({ serviceId: otherService.id })).status).toBe(404);
  });
});

describe("booking", () => {
  it("books anyone free, then the next person, then refuses a full slot", async () => {
    const first = await book();
    expect(first.status).toBe(201);
    const { booking: created } = await first.json();
    expect(created).toMatchObject({
      startsAt: "2026-12-07T08:00:00.000Z",
      endsAt: "2026-12-07T08:30:00.000Z",
      priceMinor: 29900,
      currency: "DKK",
    });
    expect(created.cancelToken.length).toBeGreaterThanOrEqual(30);
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: created.id } });
    expect(stored.cancelTokenHash).not.toBe(created.cancelToken);
    expect(stored.customerPhone).toBe("+4512345678");

    expect((await book({ customerPhone: "22222222" })).status).toBe(201);
    const full = await book({ customerPhone: "33333333" });
    expect([full.status, (await full.json()).error]).toEqual([409, "slot_unavailable"]);
  });

  it("never double-books one staff member under parallel requests", async () => {
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        book({ staffId: staffA, customerPhone: `4000000${i}` }).then((r) => r.status),
      ),
    );
    expect(results.filter((status) => status === 201)).toHaveLength(1);
    expect(results.filter((status) => status === 409)).toHaveLength(5);
    expect(await prisma.booking.count({ where: { staffId: staffA } })).toBe(1);
  });

  it("is also guarded by the database itself", async () => {
    const base = {
      shopId,
      serviceId,
      staffId: staffA,
      customerName: "A",
      customerPhone: "+4511111111",
      language: "da",
      priceMinor: 1,
      currency: "DKK",
    };
    await prisma.booking.create({
      data: {
        ...base,
        startsAt: new Date("2026-12-07T10:00:00Z"),
        endsAt: new Date("2026-12-07T10:30:00Z"),
        cancelTokenHash: "h1",
      },
    });
    await expect(
      prisma.booking.create({
        data: {
          ...base,
          startsAt: new Date("2026-12-07T10:15:00Z"),
          endsAt: new Date("2026-12-07T10:45:00Z"),
          cancelTokenHash: "h2",
        },
      }),
    ).rejects.toThrow();
    // A cancelled booking does not block the time.
    await prisma.booking.updateMany({ data: { status: "CANCELLED" } });
    await expect(
      prisma.booking.create({
        data: {
          ...base,
          startsAt: new Date("2026-12-07T10:15:00Z"),
          endsAt: new Date("2026-12-07T10:45:00Z"),
          cancelTokenHash: "h3",
        },
      }),
    ).resolves.toBeTruthy();
  });

  it("refuses times that are not offered: too soon, off-grid, closed", async () => {
    for (const startsAt of [
      "2026-12-07T07:30:00+01:00",
      "2026-12-07T09:05:00+01:00",
      "2026-12-07T17:00:00+01:00",
      "2026-12-12T10:00:00+01:00",
    ]) {
      const response = await book({ startsAt });
      expect(response.status).toBe(409);
    }
  });

  it("validates the customer's details", async () => {
    for (const overrides of [
      { customerPhone: "123" },
      { customerName: "A" },
      { language: "fa" },
      { priceMinor: 0 },
    ]) {
      const response = await book(overrides);
      expect([response.status, (await response.json()).error]).toEqual([400, "invalid_request"]);
    }
  });

  it("limits open bookings per phone number", async () => {
    for (const time of ["09:00", "10:00", "11:00"]) {
      expect((await book({ startsAt: `2026-12-07T${time}:00+01:00` })).status).toBe(201);
    }
    const fourth = await book({ startsAt: "2026-12-07T12:00:00+01:00" });
    expect([fourth.status, (await fourth.json()).error]).toEqual([409, "too_many_bookings"]);
  });
});

describe("cancelling", () => {
  it("cancels with the token and frees the time", async () => {
    const { booking: created } = await (await book({ staffId: staffA })).json();
    const response = await cancelRoute.POST(
      post("/api/site/bookings/cancel", { token: created.cancelToken }),
    );
    expect(response.status).toBe(200);
    expect((await book({ staffId: staffA, customerPhone: "55555555" })).status).toBe(201);
    const again = await cancelRoute.POST(
      post("/api/site/bookings/cancel", { token: created.cancelToken }),
    );
    expect(again.status).toBe(404);
  });

  it("refuses unknown tokens, other salons' hosts and late cancellations", async () => {
    const { booking: created } = await (await book()).json();
    expect(
      (await cancelRoute.POST(post("/api/site/bookings/cancel", { token: "x".repeat(32) }))).status,
    ).toBe(404);
    await makeShop("other");
    expect(
      (
        await cancelRoute.POST(
          post("/api/site/bookings/cancel", { token: created.cancelToken }, "other.example.com"),
        )
      ).status,
    ).toBe(404);
    vi.setSystemTime(new Date("2026-12-07T07:30:00Z")); // 30 minutes before the start
    const late = await cancelRoute.POST(
      post("/api/site/bookings/cancel", { token: created.cancelToken }),
    );
    expect([late.status, (await late.json()).error]).toEqual([409, "cancel_too_late"]);
  });
});
