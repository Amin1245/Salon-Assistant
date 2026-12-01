import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { siteRoute } from "@/lib/api/site-route";
import { listPublicServices } from "@/lib/booking/service";

export const GET = siteRoute(async (_request, shopId) =>
  NextResponse.json({ services: await listPublicServices(prisma, shopId) }),
);
