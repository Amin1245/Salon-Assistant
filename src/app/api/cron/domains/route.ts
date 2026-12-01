import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isCronAuthorized } from "@/lib/api/cron-auth";
import { recheckDomains } from "@/lib/domains/service";
import { getDomainProvider } from "@/lib/domains/runtime";

export const dynamic = "force-dynamic";

/** Daily re-check of salon domains (vercel.json crons). Needs CRON_SECRET and the Vercel keys. */
export async function GET(request: Request): Promise<Response> {
  if (!isCronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const provider = getDomainProvider();
  if (!provider) return NextResponse.json({ skipped: "hosting_not_connected" });
  return NextResponse.json(await recheckDomains(prisma, provider));
}
