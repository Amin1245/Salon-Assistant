import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { actorOf, parseBody, superRoute } from "@/lib/api/super-route";
import { createShopSchema } from "@/lib/shops/schemas";
import { createShop, listShops } from "@/lib/shops/service";

export const GET = superRoute(async () => NextResponse.json({ shops: await listShops(prisma) }));

export const POST = superRoute(async (request, session) => {
  const input = await parseBody(request, createShopSchema);
  const shop = await createShop(prisma, actorOf(session), input);
  return NextResponse.json({ shop }, { status: 201 });
});
