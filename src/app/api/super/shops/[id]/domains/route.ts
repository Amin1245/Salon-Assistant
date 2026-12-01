import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { serverEnv } from "@/lib/env";
import { actorOf, parseBody, superRoute } from "@/lib/api/super-route";
import { addShopDomain, listShopDomains } from "@/lib/domains/service";
import { getDomainProvider } from "@/lib/domains/runtime";

type Context = { params: Promise<{ id: string }> };

const addDomainSchema = z.object({ hostname: z.string().min(3).max(260) }).strict();

export const GET = superRoute<Context>(async (_request, _session, { params }) => {
  const { id } = await params;
  const provider = getDomainProvider();
  return NextResponse.json({
    hostingConnected: provider !== null,
    domains: await listShopDomains(prisma, provider, id),
  });
});

export const POST = superRoute<Context>(async (request, session, { params }) => {
  const { id } = await params;
  const { hostname } = await parseBody(request, addDomainSchema);
  const domain = await addShopDomain(
    prisma,
    getDomainProvider(),
    actorOf(session),
    id,
    hostname,
    serverEnv().PLATFORM_ROOT_DOMAIN,
  );
  return NextResponse.json({ domain }, { status: 201 });
});
