import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  cancelBookingByToken,
  createBooking,
  createService,
  createStaff,
  setOpeningHours,
} from "@/lib/booking/service";

const prisma = new PrismaClient();
const now = new Date("2026-12-07T06:00:00Z");

afterAll(async () => {
  await prisma.shop.deleteMany({ where: { slug: "cancelrace" } });
  await prisma.$disconnect();
});

describe("parallel cancels", () => {
  it("succeed exactly once", async () => {
    await prisma.shop.deleteMany({ where: { slug: "cancelrace" } });
    const shop = await prisma.shop.create({
      data: {
        name: "C",
        slug: "cancelrace",
        status: "ACTIVE",
        features: { booking: true },
        locale: "da-DK",
        currency: "DKK",
        timezone: "Europe/Copenhagen",
      },
    });
    await setOpeningHours(prisma, shop.id, [{ weekday: 1, opensMin: 540, closesMin: 1020 }]);
    const service = await createService(prisma, shop.id, {
      nameDa: "A",
      nameEn: "A",
      durationMin: 30,
      priceMinor: 1,
    });
    await createStaff(prisma, shop.id, "S", [service.id]);
    const booking = await createBooking(
      prisma,
      shop.id,
      {
        serviceId: service.id,
        staffId: null,
        startsAt: "2026-12-07T12:00:00+01:00",
        customerName: "C",
        customerPhone: "+4512345678",
        language: "da",
      },
      now,
    );
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        cancelBookingByToken(prisma, shop.id, booking.cancelToken, now).then(
          () => "ok",
          (error: { code?: string }) => error.code,
        ),
      ),
    );
    expect(results.filter((r) => r === "ok")).toHaveLength(1);
    expect(results.filter((r) => r === "booking_not_found")).toHaveLength(4);
  });
});
