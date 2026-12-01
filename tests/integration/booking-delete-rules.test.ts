import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { createService, createStaff } from "@/lib/booking/service";

const prisma = new PrismaClient();

afterAll(async () => {
  await prisma.shop.deleteMany({ where: { slug: "deleterules" } });
  await prisma.$disconnect();
});

describe("deleting with bookings", () => {
  it("blocks deleting a staff member or service that has bookings, but deletes a whole salon", async () => {
    const shop = await prisma.shop.create({
      data: {
        name: "D",
        slug: "deleterules",
        status: "ACTIVE",
        locale: "da-DK",
        currency: "DKK",
        timezone: "Europe/Copenhagen",
      },
    });
    const service = await createService(prisma, shop.id, {
      nameDa: "A",
      nameEn: "A",
      durationMin: 30,
      priceMinor: 1,
    });
    const staff = await createStaff(prisma, shop.id, "S", [service.id]);
    await prisma.booking.create({
      data: {
        shopId: shop.id,
        serviceId: service.id,
        staffId: staff.id,
        startsAt: new Date("2026-12-07T08:00:00Z"),
        endsAt: new Date("2026-12-07T08:30:00Z"),
        customerName: "C",
        customerPhone: "+4512345678",
        language: "da",
        priceMinor: 1,
        currency: "DKK",
        cancelTokenHash: "delete-rules-hash",
      },
    });
    await expect(prisma.staff.delete({ where: { id: staff.id } })).rejects.toThrow();
    await expect(prisma.service.delete({ where: { id: service.id } })).rejects.toThrow();
    await prisma.shop.delete({ where: { id: shop.id } });
    expect(await prisma.booking.count({ where: { shopId: shop.id } })).toBe(0);
  });
});
