import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { actorOf, superRoute } from "@/lib/api/super-route";
import { removeShopDomain } from "@/lib/domains/service";
import { getDomainProvider } from "@/lib/domains/runtime";

type Context = { params: Promise<{ id: string; domainId: string }> };

export const DELETE = superRoute<Context>(async (_request, session, { params }) => {
  const { id, domainId } = await params;
  await removeShopDomain(prisma, getDomainProvider(), actorOf(session), id, domainId);
  return new NextResponse(null, { status: 204 });
});
