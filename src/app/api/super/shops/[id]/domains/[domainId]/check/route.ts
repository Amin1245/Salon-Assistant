import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { superRoute } from "@/lib/api/super-route";
import { checkShopDomain } from "@/lib/domains/service";
import { getDomainProvider } from "@/lib/domains/runtime";

type Context = { params: Promise<{ id: string; domainId: string }> };

export const POST = superRoute<Context>(async (_request, _session, { params }) => {
  const { id, domainId } = await params;
  return NextResponse.json({
    domain: await checkShopDomain(prisma, getDomainProvider(), id, domainId),
  });
});
