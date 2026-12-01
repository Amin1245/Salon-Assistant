import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { actorOf, parseBody, superRoute } from "@/lib/api/super-route";
import { createPlanSchema } from "@/lib/shops/schemas";
import { createPlan, listPlans } from "@/lib/shops/service";

export const GET = superRoute(async () => NextResponse.json({ plans: await listPlans(prisma) }));

export const POST = superRoute(async (request, session) => {
  const input = await parseBody(request, createPlanSchema);
  const plan = await createPlan(prisma, actorOf(session), input);
  return NextResponse.json({ plan: { id: plan.id, name: plan.name } }, { status: 201 });
});
