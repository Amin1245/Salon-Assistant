import { localDate } from "@/lib/time/zoned";
import { requireSuperSession } from "@/lib/auth/super-server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { serverEnv } from "@/lib/env";
import { ServiceError } from "@/lib/errors";
import { getShop, listPlans } from "@/lib/shops/service";
import { adminMessages as t } from "@/lib/i18n/admin-messages";
import { Card, PageHeader, StatusBadge } from "@/components/admin/ui";
import { FeatureToggles } from "./FeatureToggles";
import { StatusActions } from "./StatusActions";
import { PlanTrialForm } from "./PlanTrialForm";
import { DomainsPanel } from "./DomainsPanel";
import { listShopDomains } from "@/lib/domains/service";
import { getDomainProvider } from "@/lib/domains/runtime";

export default async function SalonPage({ params }: { params: Promise<{ id: string }> }) {
  // Client navigation re-renders only the page, not the layout, so each page checks the session too.
  await requireSuperSession();
  const { id } = await params;
  const shop = await getShop(prisma, id).catch((error: unknown) => {
    if (error instanceof ServiceError && error.status === 404) notFound();
    throw error;
  });
  const plans = (await listPlans(prisma))
    .filter((plan) => plan.active || plan.id === shop.plan?.id)
    .map(({ id: planId, name }) => ({ id: planId, name }));
  const today = localDate(new Date(), shop.timezone);
  const trialRunning = shop.trialEndsOn !== null && shop.trialEndsOn >= today;
  const domainProvider = getDomainProvider();
  const domains = await listShopDomains(prisma, domainProvider, shop.id);
  const platformHost = `${shop.slug}.${serverEnv().PLATFORM_ROOT_DOMAIN}`;

  return (
    <>
      <Link
        href="/super"
        className="inline-flex min-h-11 items-center self-start font-medium text-accent"
      >
        ← {t.salonForm.back}
      </Link>
      <PageHeader
        title={shop.name}
        intro={`${platformHost} · ${t.salonDetail.created} ${localDate(new Date(shop.createdAt), shop.timezone)}`}
        actions={<StatusBadge status={shop.status} trialEndsOn={shop.trialEndsOn} />}
      />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(340px,1fr))] items-start gap-6">
        <Card>
          <h2 className="m-0 mb-1 text-lg font-semibold">{t.features.title}</h2>
          <p className="mb-3 text-sm text-ink-muted">{t.features.intro}</p>
          <FeatureToggles shopId={shop.id} initial={shop.features} />
        </Card>
        <div className="flex flex-col gap-6">
          <Card>
            <h2 className="m-0 mb-1 text-lg font-semibold">{t.salonDetail.statusTitle}</h2>
            <p className="mb-3 text-sm text-ink-muted">{t.salonDetail.statusIntro}</p>
            <StatusActions shopId={shop.id} status={shop.status} trialRunning={trialRunning} />
          </Card>
          <Card>
            <h2 className="m-0 mb-3 text-lg font-semibold">{t.salonDetail.planTitle}</h2>
            <PlanTrialForm
              shopId={shop.id}
              plans={plans}
              planId={shop.plan?.id ?? null}
              trialEndsOn={shop.trialEndsOn}
            />
          </Card>
          <Card>
            <h2 className="m-0 mb-3 text-lg font-semibold">{t.domains.title}</h2>
            <DomainsPanel
              shopId={shop.id}
              platformHost={platformHost}
              hostingConnected={domainProvider !== null}
              initial={domains}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
