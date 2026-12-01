import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/errors";
import { siteRoute } from "@/lib/api/site-route";
import { availabilityQuerySchema } from "@/lib/booking/schemas";
import { getAvailability } from "@/lib/booking/service";
import { requireShopFeature } from "@/lib/shops/service";

export const GET = siteRoute(async (request, shopId) => {
  await requireShopFeature(prisma, shopId, "booking");
  const params = new URL(request.url).searchParams;
  const parsed = availabilityQuerySchema.safeParse({
    serviceId: params.get("serviceId"),
    date: params.get("date"),
  });
  if (!parsed.success) throw new ServiceError("invalid_request", 400);
  const staffId = params.get("staffId");
  const slots = await getAvailability(
    prisma,
    shopId,
    parsed.data.serviceId,
    parsed.data.date,
    new Date(),
    staffId && staffId.length <= 40 ? staffId : null,
  );
  return NextResponse.json({
    slots: slots.map((slot) => ({
      startsAt: slot.startsAt.toISOString(),
      staffIds: slot.staffIds,
    })),
  });
});
