import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { actorOf, parseBody, superRoute } from "@/lib/api/super-route";
import { updateShopSchema } from "@/lib/shops/schemas";
import { getShop, updateShop } from "@/lib/shops/service";

type Context = { params: Promise<{ id: string }> };

export const GET = superRoute<Context>(async (_request, _session, { params }) => {
  const { id } = await params;
  return NextResponse.json({ shop: await getShop(prisma, id) });
});

export const PATCH = superRoute<Context>(async (request, session, { params }) => {
  const { id } = await params;
  const input = await parseBody(request, updateShopSchema);
  return NextResponse.json({ shop: await updateShop(prisma, actorOf(session), id, input) });
});
