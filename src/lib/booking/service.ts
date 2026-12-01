import { createHash, randomBytes } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { bookingDefaults } from "@config/booking";
import { ServiceError } from "@/lib/errors";
import { requireShopFeature } from "@/lib/shops/service";
import { addDays, localDate, startOfLocalDay, endOfLocalDay } from "@/lib/time/zoned";
import { availableSlots, type Slot } from "./availability";
import type { CreateBookingInput } from "./schemas";

type Db = PrismaClient;

export type PublicService = {
  id: string;
  name: { da: string; en: string };
  durationMin: number;
  priceMinor: number;
  currency: string;
  staff: { id: string; name: string }[];
};

/** Active services that at least one active staff member offers, in display order. */
export async function listPublicServices(db: Db, shopId: string): Promise<PublicService[]> {
  await requireShopFeature(db, shopId, "booking");
  const services = await db.service.findMany({
    where: { shopId, active: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      staff: {
        where: { staff: { active: true, shopId } },
        include: { staff: { select: { id: true, name: true, sortOrder: true } } },
      },
    },
  });
  return services
    .filter((service) => service.staff.length > 0)
    .map((service) => ({
      id: service.id,
      name: { da: service.nameDa, en: service.nameEn },
      durationMin: service.durationMin,
      priceMinor: service.priceMinor,
      currency: service.currency,
      staff: service.staff
        .map(({ staff }) => staff)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(({ id, name }) => ({ id, name })),
    }));
}

async function bookableService(
  db: Db | Prisma.TransactionClient,
  shopId: string,
  serviceId: string,
) {
  const service = await db.service.findFirst({
    where: { id: serviceId, shopId, active: true },
    include: {
      staff: {
        where: { staff: { active: true, shopId } },
        // "Anyone free" picks staff in this order, so the choice is the same everywhere.
        orderBy: [{ staff: { sortOrder: "asc" } }, { staff: { createdAt: "asc" } }],
        select: { staffId: true },
      },
    },
  });
  if (!service || service.staff.length === 0) {
    throw new ServiceError("service_not_found", 404, "Service not found");
  }
  return service;
}

/** Free start times for one service on one local date, for anyone or for one staff member. */
export async function getAvailability(
  db: Db | Prisma.TransactionClient,
  shopId: string,
  serviceId: string,
  date: string,
  now: Date,
  staffId?: string | null,
): Promise<Slot[]> {
  const shop = await db.shop.findUniqueOrThrow({
    where: { id: shopId },
    select: { timezone: true },
  });
  const today = localDate(now, shop.timezone);
  if (date < today || date > addDays(today, bookingDefaults.maxDaysAhead)) {
    throw new ServiceError("date_out_of_range", 400, "Date is outside the booking window");
  }
  const service = await bookableService(db, shopId, serviceId);
  let staffIds = service.staff.map((row) => row.staffId);
  if (staffId) {
    if (!staffIds.includes(staffId))
      throw new ServiceError("staff_not_found", 404, "Staff not found");
    staffIds = [staffId];
  }

  const dayStart = startOfLocalDay(date, shop.timezone);
  const dayEnd = endOfLocalDay(date, shop.timezone);
  const [openingHours, bookings] = await Promise.all([
    db.openingHour.findMany({ where: { shopId } }),
    db.booking.findMany({
      where: {
        shopId,
        staffId: { in: staffIds },
        status: "CONFIRMED",
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart },
      },
      select: { staffId: true, startsAt: true, endsAt: true },
    }),
  ]);

  return availableSlots({
    date,
    timeZone: shop.timezone,
    openingHours,
    durationMin: service.durationMin,
    stepMin: bookingDefaults.slotStepMin,
    staff: staffIds.map((id) => ({
      staffId: id,
      busy: bookings
        .filter((booking) => booking.staffId === id)
        .map((booking) => ({ start: booking.startsAt, end: booking.endsAt })),
    })),
    notBefore: new Date(now.getTime() + bookingDefaults.minLeadMin * 60_000),
  });
}

export const hashCancelToken = (token: string) => createHash("sha256").update(token).digest("hex");

function isOverlapViolation(error: unknown): boolean {
  // Postgres exclusion_violation (23P01) on our constraint. Prisma reports it as a known or
  // unknown request error depending on version; both carry the constraint name in the message.
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) &&
    !(error instanceof Prisma.PrismaClientUnknownRequestError)
  ) {
    return false;
  }
  return error.message.includes("Booking_no_overlap");
}

export type CreatedBooking = {
  id: string;
  startsAt: string;
  endsAt: string;
  staff: { id: string; name: string };
  service: { id: string; name: { da: string; en: string } };
  priceMinor: number;
  currency: string;
  /** Shown to the customer once; only its hash is stored. */
  cancelToken: string;
};

/**
 * Books a slot. The slot is re-computed on the server (the client's list may be stale), "anyone"
 * picks the first free staff member, and the database's exclusion constraint is the final guard
 * when two customers book the same staff member at the same moment.
 */
export async function createBooking(
  db: Db,
  shopId: string,
  input: CreateBookingInput,
  now: Date = new Date(),
): Promise<CreatedBooking> {
  await requireShopFeature(db, shopId, "booking");
  const startsAt = new Date(input.startsAt);
  const shop = await db.shop.findUniqueOrThrow({
    where: { id: shopId },
    select: { timezone: true },
  });
  const date = localDate(startsAt, shop.timezone);

  const slots = await getAvailability(db, shopId, input.serviceId, date, now, input.staffId);
  const slot = slots.find((candidate) => candidate.startsAt.getTime() === startsAt.getTime());
  if (!slot) throw new ServiceError("slot_unavailable", 409, "That time is no longer free");

  const service = await bookableService(db, shopId, input.serviceId);
  const cancelToken = randomBytes(24).toString("base64url");
  // Try each free staff member in turn: another customer may take one between check and insert.
  for (const staffId of slot.staffIds) {
    try {
      // One transaction per attempt: the per-phone count and the insert are atomic (advisory
      // lock per salon and phone), and an overlap error only aborts this attempt.
      const booking = await db.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${shopId}:${input.customerPhone}`}))`;
        const open = await tx.booking.count({
          where: {
            shopId,
            customerPhone: input.customerPhone,
            status: "CONFIRMED",
            startsAt: { gt: now },
          },
        });
        if (open >= bookingDefaults.maxOpenBookingsPerPhone) {
          throw new ServiceError(
            "too_many_bookings",
            409,
            "Too many open bookings for this phone number",
          );
        }
        return tx.booking.create({
          data: {
            shopId,
            serviceId: service.id,
            staffId,
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
            customerName: input.customerName,
            customerPhone: input.customerPhone,
            customerEmail: input.customerEmail ?? null,
            language: input.language,
            priceMinor: service.priceMinor,
            currency: service.currency,
            cancelTokenHash: hashCancelToken(cancelToken),
          },
          include: { staff: { select: { id: true, name: true } } },
        });
      });
      return {
        id: booking.id,
        startsAt: booking.startsAt.toISOString(),
        endsAt: booking.endsAt.toISOString(),
        staff: booking.staff,
        service: { id: service.id, name: { da: service.nameDa, en: service.nameEn } },
        priceMinor: booking.priceMinor,
        currency: booking.currency,
        cancelToken,
      };
    } catch (error) {
      if (!isOverlapViolation(error)) throw error;
    }
  }
  throw new ServiceError("slot_unavailable", 409, "That time is no longer free");
}

/** Cancels by the customer's token, until the cutoff before the start. Same answer for unknown tokens. */
export async function cancelBookingByToken(
  db: Db,
  shopId: string,
  token: string,
  now: Date = new Date(),
): Promise<{ id: string; startsAt: string }> {
  const booking = await db.booking.findUnique({
    where: { cancelTokenHash: hashCancelToken(token) },
  });
  if (!booking || booking.shopId !== shopId || booking.status !== "CONFIRMED") {
    throw new ServiceError("booking_not_found", 404, "Booking not found");
  }
  if (booking.startsAt.getTime() - now.getTime() < bookingDefaults.cancelCutoffMin * 60_000) {
    throw new ServiceError("cancel_too_late", 409, "Too late to cancel online");
  }
  // Scoped and guarded, so two cancels at once (or a cancel racing an admin change) count once.
  const { count } = await db.booking.updateMany({
    where: { id: booking.id, shopId, status: "CONFIRMED" },
    data: { status: "CANCELLED" },
  });
  if (count === 0) throw new ServiceError("booking_not_found", 404, "Booking not found");
  return { id: booking.id, startsAt: booking.startsAt.toISOString() };
}

// ----- Catalog management (used by the admin panels and by seeding) -----

export type ServiceInput = {
  nameDa: string;
  nameEn: string;
  durationMin: number;
  priceMinor: number;
  sortOrder?: number;
};

export async function createService(db: Db, shopId: string, input: ServiceInput) {
  const shop = await db.shop.findUnique({ where: { id: shopId }, select: { currency: true } });
  if (!shop) throw new ServiceError("shop_not_found", 404, "Salon not found");
  return db.service.create({ data: { shopId, currency: shop.currency, ...input } });
}

export async function createStaff(db: Db, shopId: string, name: string, serviceIds: string[]) {
  const owned = await db.service.count({ where: { shopId, id: { in: serviceIds } } });
  if (owned !== new Set(serviceIds).size) {
    throw new ServiceError("service_not_found", 404, "Service not found in this salon");
  }
  return db.staff.create({
    data: {
      shopId,
      name,
      services: { create: [...new Set(serviceIds)].map((serviceId) => ({ serviceId })) },
    },
  });
}

/** Replaces the salon's weekly opening hours. Windows on one day must not overlap. */
export async function setOpeningHours(
  db: Db,
  shopId: string,
  windows: { weekday: number; opensMin: number; closesMin: number }[],
) {
  for (const weekday of new Set(windows.map((w) => w.weekday))) {
    const day = windows
      .filter((w) => w.weekday === weekday)
      .sort((a, b) => a.opensMin - b.opensMin);
    for (let i = 1; i < day.length; i += 1) {
      if (day[i]!.opensMin < day[i - 1]!.closesMin) {
        throw new ServiceError("invalid_request", 400, "Opening hours overlap");
      }
    }
  }
  await db.$transaction([
    db.openingHour.deleteMany({ where: { shopId } }),
    db.openingHour.createMany({ data: windows.map((window) => ({ shopId, ...window })) }),
  ]);
}
