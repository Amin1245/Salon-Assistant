import {
  Prisma,
  type PrismaClient,
  type ShopStatus,
  type SubscriptionStatus,
} from "@prisma/client";
import { marketDefaults } from "@config/market";
import { shopDefaults } from "@config/shops";
import { ServiceError } from "@/lib/errors";
import { auditActions } from "@/lib/audit";
import {
  emptyFeatures,
  enabledFeatureList,
  mergeFeatures,
  parseFeatures,
  type FeatureKey,
  type Features,
} from "@/lib/tenancy/features";
import { endOfLocalDay, localDate } from "@/lib/time/zoned";
import type { CreatePlanInput, CreateShopInput, UpdateShopInput } from "./schemas";

type Db = PrismaClient;

export type ShopSummary = {
  id: string;
  name: string;
  slug: string;
  status: ShopStatus;
  features: Features;
  enabledFeatures: FeatureKey[];
  trialEndsOn: string | null;
  plan: { id: string; name: string } | null;
  customDomains: string[];
  timezone: string;
  createdAt: string;
};

const shopInclude = {
  domains: { select: { hostname: true }, orderBy: { createdAt: "asc" } },
  subscriptions: {
    orderBy: { createdAt: "desc" },
    take: 1,
    include: { plan: { select: { id: true, name: true } } },
  },
} satisfies Prisma.ShopInclude;

type ShopWithRelations = Prisma.ShopGetPayload<{ include: typeof shopInclude }>;

function toSummary(shop: ShopWithRelations): ShopSummary {
  const features = parseFeatures(shop.features);
  const plan = shop.subscriptions[0]?.plan ?? null;
  return {
    id: shop.id,
    name: shop.name,
    slug: shop.slug,
    status: shop.status,
    features,
    enabledFeatures: enabledFeatureList(features),
    // trialEndsAt is the first instant after the trial, so the last trial day is one ms earlier.
    trialEndsOn: shop.trialEndsAt
      ? localDate(new Date(shop.trialEndsAt.getTime() - 1), shop.timezone)
      : null,
    plan: plan ? { id: plan.id, name: plan.name } : null,
    customDomains: shop.domains.map((domain) => domain.hostname),
    timezone: shop.timezone,
    createdAt: shop.createdAt.toISOString(),
  };
}

/** True for a unique-constraint error, optionally only when it is on the given column. */
function isUniqueViolation(error: unknown, field?: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002")
    return false;
  if (!field) return true;
  const target = (error.meta as { target?: unknown } | undefined)?.target;
  return Array.isArray(target) ? target.includes(field) : target === field;
}

function trialEnd(trialEndsOn: string | undefined, timeZone: string, now: Date): Date {
  if (trialEndsOn) {
    const end = endOfLocalDay(trialEndsOn, timeZone);
    if (end.getTime() <= now.getTime()) {
      throw new ServiceError("trial_end_in_past", 400, "The trial end date has passed");
    }
    return end;
  }
  const today = localDate(now, timeZone);
  const [y, m, d] = today.split("-").map(Number) as [number, number, number];
  const target = new Date(Date.UTC(y, m - 1, d + shopDefaults.trialDays))
    .toISOString()
    .slice(0, 10);
  return endOfLocalDay(target, timeZone);
}

function subscriptionStatusFor(status: ShopStatus): SubscriptionStatus {
  if (status === "ACTIVE") return "ACTIVE";
  if (status === "TRIAL") return "TRIAL";
  return "PAUSED";
}

async function activePlan(db: Prisma.TransactionClient, planId: string) {
  const plan = await db.plan.findUnique({ where: { id: planId } });
  if (!plan || !plan.active) throw new ServiceError("plan_not_found", 400, "Unknown plan");
  return plan;
}

export async function listShops(db: Db): Promise<ShopSummary[]> {
  const shops = await db.shop.findMany({ include: shopInclude, orderBy: { createdAt: "desc" } });
  return shops.map(toSummary);
}

export async function getShop(db: Db, shopId: string): Promise<ShopSummary> {
  const shop = await db.shop.findUnique({ where: { id: shopId }, include: shopInclude });
  if (!shop) throw new ServiceError("shop_not_found", 404, "Salon not found");
  return toSummary(shop);
}

export async function createShop(
  db: Db,
  actor: string,
  input: CreateShopInput,
  now: Date = new Date(),
): Promise<ShopSummary> {
  const timezone = marketDefaults.timezone;
  const trialEndsAt = trialEnd(input.trialEndsOn, timezone, now);
  try {
    const id = await db.$transaction(async (tx) => {
      const plan = input.planId ? await activePlan(tx, input.planId) : null;
      const base = plan ? parseFeatures(plan.features) : emptyFeatures();
      const features = mergeFeatures(base, input.features ?? {});
      const shop = await tx.shop.create({
        data: {
          name: input.name,
          slug: input.slug,
          status: "TRIAL",
          features,
          trialEndsAt,
          locale: marketDefaults.locale,
          currency: marketDefaults.currency,
          timezone,
        },
      });
      if (plan) {
        await tx.subscription.create({
          data: { shopId: shop.id, planId: plan.id, status: "TRIAL", trialEndsAt },
        });
      }
      await tx.auditLog.create({
        data: {
          actor,
          action: auditActions.shopCreate,
          shopId: shop.id,
          target: shop.id,
          metadata: { slug: shop.slug, planId: plan?.id ?? null, features },
        },
      });
      return shop.id;
    });
    return getShop(db, id);
  } catch (error) {
    if (isUniqueViolation(error, "slug")) {
      throw new ServiceError("slug_taken", 409, "Slug already in use");
    }
    throw error;
  }
}

export async function updateShop(
  db: Db,
  actor: string,
  shopId: string,
  input: UpdateShopInput,
  now: Date = new Date(),
): Promise<ShopSummary> {
  await db.$transaction(async (tx) => {
    // Lock the row so two concurrent updates cannot both merge from the same old feature set.
    await tx.$queryRaw`SELECT id FROM "Shop" WHERE id = ${shopId} FOR UPDATE`;
    const shop = await tx.shop.findUnique({
      where: { id: shopId },
      include: { subscriptions: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    if (!shop) throw new ServiceError("shop_not_found", 404, "Salon not found");

    const before = {
      name: shop.name,
      status: shop.status,
      features: parseFeatures(shop.features),
      planId: shop.subscriptions[0]?.planId ?? null,
      trialEndsAt: shop.trialEndsAt?.toISOString() ?? null,
    };
    const data: Prisma.ShopUpdateInput = {};
    const after: Record<string, unknown> = {};

    if (input.name !== undefined) {
      data.name = after.name = input.name;
    }
    if (input.features) {
      const features = mergeFeatures(before.features, input.features);
      data.features = features;
      after.features = features;
    }
    if (input.status !== undefined) {
      data.status = after.status = input.status;
    }
    let trialEndsAt: Date | null | undefined;
    if (input.trialEndsOn !== undefined) {
      trialEndsAt =
        input.trialEndsOn === null ? null : trialEnd(input.trialEndsOn, shop.timezone, now);
      data.trialEndsAt = trialEndsAt;
      after.trialEndsAt = trialEndsAt?.toISOString() ?? null;
    }
    const subscriptionStatus = subscriptionStatusFor(input.status ?? shop.status);
    if (input.planId !== undefined && input.planId !== before.planId) {
      const plan = await activePlan(tx, input.planId);
      await tx.subscription.create({
        data: {
          shopId,
          planId: plan.id,
          status: subscriptionStatus,
          trialEndsAt: trialEndsAt === undefined ? shop.trialEndsAt : trialEndsAt,
        },
      });
      after.planId = plan.id;
    } else if (shop.subscriptions[0] && (trialEndsAt !== undefined || input.status !== undefined)) {
      // Keep the current subscription in step with the salon's status and trial date.
      await tx.subscription.update({
        where: { id: shop.subscriptions[0].id },
        data: {
          status: subscriptionStatus,
          ...(trialEndsAt === undefined ? {} : { trialEndsAt }),
        },
      });
    }

    if (Object.keys(after).length === 0) return;
    await tx.shop.update({ where: { id: shopId }, data });
    await tx.auditLog.create({
      data: {
        actor,
        action: auditActions.shopUpdate,
        shopId,
        target: shopId,
        metadata: {
          before: Object.fromEntries(
            Object.keys(after).map((key) => [key, before[key as keyof typeof before]]),
          ),
          after,
        } as Prisma.InputJsonValue,
      },
    });
  });
  return getShop(db, shopId);
}

/**
 * Server-side feature gate for every salon API. Throws 404 for an unknown salon, 403 when the salon
 * is paused or suspended, and 403 when the feature is switched off. Reads the database every time,
 * so a toggle takes effect on the next request.
 */
export async function requireShopFeature(db: Db, shopId: string, feature: FeatureKey) {
  const shop = await db.shop.findUnique({
    where: { id: shopId },
    select: { id: true, status: true, features: true },
  });
  if (!shop) throw new ServiceError("shop_not_found", 404, "Salon not found");
  if (shop.status === "PAUSED" || shop.status === "SUSPENDED") {
    throw new ServiceError("shop_inactive", 403, "This salon is not active");
  }
  if (!parseFeatures(shop.features)[feature]) {
    throw new ServiceError("feature_disabled", 403, `Feature ${feature} is switched off`);
  }
  return shop;
}

export type PlanSummary = {
  id: string;
  name: string;
  priceMinor: number;
  currency: string;
  features: Features;
  active: boolean;
  shopCount: number;
};

export async function listPlans(db: Db): Promise<PlanSummary[]> {
  const plans = await db.plan.findMany({
    orderBy: { priceMinor: "asc" },
    include: { _count: { select: { subscriptions: true } } },
  });
  return plans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    priceMinor: plan.priceMinor,
    currency: plan.currency,
    features: parseFeatures(plan.features),
    active: plan.active,
    shopCount: plan._count.subscriptions,
  }));
}

export async function createPlan(db: Db, actor: string, input: CreatePlanInput) {
  const features = mergeFeatures(emptyFeatures(), input.features ?? {});
  try {
    return await db.$transaction(async (tx) => {
      const plan = await tx.plan.create({
        data: {
          name: input.name,
          priceMinor: input.priceMinor,
          currency: input.currency,
          features,
        },
      });
      await tx.auditLog.create({
        data: {
          actor,
          action: auditActions.planCreate,
          target: plan.id,
          metadata: {
            name: plan.name,
            priceMinor: plan.priceMinor,
            currency: plan.currency,
            features,
          },
        },
      });
      return plan;
    });
  } catch (error) {
    if (isUniqueViolation(error, "name"))
      throw new ServiceError("plan_name_taken", 409, "Plan name already in use");
    throw error;
  }
}
