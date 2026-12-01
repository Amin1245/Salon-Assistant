import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBody } from "@/lib/api/super-route";
import { siteRoute } from "@/lib/api/site-route";
import { cancelBookingSchema } from "@/lib/booking/schemas";
import { cancelBookingByToken } from "@/lib/booking/service";

export const POST = siteRoute(async (request, shopId) => {
  const { token } = await parseBody(request, cancelBookingSchema);
  return NextResponse.json({ booking: await cancelBookingByToken(prisma, shopId, token) });
});
