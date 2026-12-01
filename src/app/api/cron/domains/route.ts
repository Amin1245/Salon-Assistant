import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isCronAuthorized } from "@/lib/api/cron-auth";
import { recheckDomains } from "@/lib/domains/service";
import { getDomainProvider } from "@/lib/domains/runtime";

export const dynamic = "force-dynamic";
/** Seconds; recheckDomains stops itself after 45 s so the summary is always returned. */
export const maxDuration = 60;

/** Daily re-check of salon domains (vercel.json crons). Needs CRON_SECRET and the Vercel keys. */
export async function GET(request: Request): Promise<Response> {
  if (!isCronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const provider = getDomainProvider();
  if (!provider) return NextResponse.json({ skipped: "hosting_not_connected" });
  try {
    return NextResponse.json(await recheckDomains(prisma, provider));
  } catch (error) {
    console.error("domain cron failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
