import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { bookingDefaults } from "@config/booking";
import { createBooking, createService, createStaff, setOpeningHours } from "@/lib/booking/service";

const prisma = new PrismaClient();
const now = new Date("2026-12-07T06:00:00Z"); // Monday 07:00 Copenhagen
let shopId = "";
let serviceId = "";

beforeEach(async () => {
  await prisma.shop.deleteMany({ where: { slug: "phonerace" } });
  shopId = (
    await prisma.shop.create({
      data: {
        name: "P",
        slug: "phonerace",
        status: "ACTIVE",
        features: { booking: true },
        locale: "da-DK",
        currency: "DKK",
        timezone: "Europe/Copenhagen",
      },
    })
  ).id;
  await setOpeningHours(prisma, shopId, [{ weekday: 1, opensMin: 540, closesMin: 1020 }]);
  serviceId = (
    await createService(prisma, shopId, {
      nameDa: "A",
      nameEn: "A",
      durationMin: 30,
      priceMinor: 1,
    })
  ).id;
  for (const name of ["S1", "S2", "S3", "S4", "S5", "S6"])
    await createStaff(prisma, shopId, name, [serviceId]);
});

afterAll(async () => {
  await prisma.shop.deleteMany({ where: { slug: "phonerace" } });
  await prisma.$disconnect();
});

describe("per-phone limit under parallel requests", () => {
  it("never lets one phone number hold more than the limit", async () => {
    const times = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"];
    const results = await Promise.all(
      times.map((time) =>
        createBooking(
          prisma,
          shopId,
          {
            serviceId,
            staffId: null,
            startsAt: `2026-12-07T${time}:00+01:00`,
            customerName: "Same Person",
            customerPhone: "+4512345678",
            language: "da",
          },
          now,
        ).then(
          () => "ok",
          (error: { code?: string }) => error.code,
        ),
      ),
    );
    expect(results.filter((r) => r === "ok")).toHaveLength(bookingDefaults.maxOpenBookingsPerPhone);
    expect(await prisma.booking.count({ where: { shopId } })).toBe(
      bookingDefaults.maxOpenBookingsPerPhone,
    );
  });
});
