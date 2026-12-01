import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { createBooking, createService, createStaff, setOpeningHours } from "@/lib/booking/service";

const prisma = new PrismaClient();
const now = new Date("2026-12-07T06:00:00Z");

afterAll(async () => {
  await prisma.shop.deleteMany({ where: { slug: "stafforder" } });
  await prisma.$disconnect();
});

describe("anyone free", () => {
  it("picks staff by their display order", async () => {
    await prisma.shop.deleteMany({ where: { slug: "stafforder" } });
    const shop = await prisma.shop.create({
      data: {
        name: "O",
        slug: "stafforder",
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
    await createStaff(prisma, shop.id, "First created", [service.id]);
    const preferred = await createStaff(prisma, shop.id, "Shown first", [service.id]);
    await prisma.staff.update({ where: { id: preferred.id }, data: { sortOrder: -1 } });
    const booking = await createBooking(
      prisma,
      shop.id,
      {
        serviceId: service.id,
        staffId: null,
        startsAt: "2026-12-07T09:00:00+01:00",
        customerName: "C",
        customerPhone: "+4512345678",
        language: "en",
      },
      now,
    );
    expect(booking.staff.name).toBe("Shown first");
  });
});
