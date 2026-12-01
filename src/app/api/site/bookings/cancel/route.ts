import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBody } from "@/lib/api/parse-body";
import { siteRoute } from "@/lib/api/site-route";
import { cancelBookingSchema } from "@/lib/booking/schemas";
import { cancelBookingByToken } from "@/lib/booking/service";

// Deliberately no feature or status check: a customer can still cancel while booking is switched
// off or the salon is paused, so nobody is left with a booking they cannot get out of.
export const POST = siteRoute(async (request, shopId) => {
  const { token } = await parseBody(request, cancelBookingSchema);
  return NextResponse.json({ booking: await cancelBookingByToken(prisma, shopId, token) });
});
