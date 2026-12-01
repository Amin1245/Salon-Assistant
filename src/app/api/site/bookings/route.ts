import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBody } from "@/lib/api/super-route";
import { siteRoute } from "@/lib/api/site-route";
import { createBookingSchema } from "@/lib/booking/schemas";
import { createBooking } from "@/lib/booking/service";

export const POST = siteRoute(async (request, shopId) => {
  const input = await parseBody(request, createBookingSchema);
  return NextResponse.json(
    { booking: await createBooking(prisma, shopId, input) },
    { status: 201 },
  );
});
