import { requireSuperSession } from "@/lib/auth/super-server";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { serverEnv } from "@/lib/env";
import { listShops } from "@/lib/shops/service";
import { adminMessages as t } from "@/lib/i18n/admin-messages";
import { salonStats } from "@/lib/shops/stats";
import { marketDefaults } from "@config/market";
import { Card, PageHeader, StatusBadge, buttonPrimary } from "@/components/admin/ui";

export default async function SalonsPage() {
  // Client navigation re-renders only the page, not the layout, so each page checks the session too.
  await requireSuperSession();
  const shops = await listShops(prisma);
  const root = serverEnv().PLATFORM_ROOT_DOMAIN;
  const counts = salonStats(shops, new Date(), marketDefaults.timezone);
  const stats = [
    { label: t.salons.statActive, value: counts.active },
    { label: t.salons.statTrial, value: counts.trial },
    { label: t.salons.statEndingSoon, value: counts.endingSoon },
    { label: t.salons.statPaused, value: counts.paused },
  ];

  return (
    <>
      <PageHeader
        title={t.salons.title}
        intro={t.salons.intro}
        actions={
          <Link href="/super/salons/new" className={`${buttonPrimary} no-underline`}>
            + {t.salons.newSalon}
          </Link>
        }
      />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-line bg-surface p-5">
            <div className="text-sm text-ink-muted">{stat.label}</div>
            <div className="font-display text-3xl font-semibold">{stat.value}</div>
          </div>
        ))}
      </div>
      <Card className="overflow-x-auto p-0">
        {shops.length === 0 ? (
          <p className="p-6 text-ink-muted">{t.salons.empty}</p>
        ) : (
          <table className="w-full min-w-[760px] border-collapse text-left">
            <caption className="px-5 py-4 text-left font-semibold">{t.salons.tableCaption}</caption>
            <thead>
              <tr className="border-b border-line text-sm text-ink-muted">
                <th scope="col" className="px-5 py-3 font-medium">
                  {t.salons.colSalon}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {t.salons.colDomain}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {t.salons.colPlan}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {t.salons.colStatus}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {t.salons.colFeatures}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  <span className="sr-only">{t.salons.colAction}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shops.map((shop) => (
                <tr key={shop.id} className="border-b border-line last:border-0">
                  <td className="px-5 py-3 font-semibold">{shop.name}</td>
                  <td className="px-5 py-3 text-ink-muted">
                    {shop.customDomains[0] ?? `${shop.slug}.${root}`}
                  </td>
                  <td className="px-5 py-3">{shop.plan?.name ?? t.salons.noPlan}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={shop.status} trialEndsOn={shop.trialEndsOn} />
                  </td>
                  <td className="px-5 py-3 text-ink-muted">
                    {shop.enabledFeatures.length
                      ? shop.enabledFeatures.map((key) => t.features[key].label).join(", ")
                      : t.salons.none}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link
                      href={`/super/salons/${shop.id}`}
                      className="inline-flex min-h-11 items-center font-semibold text-accent"
                    >
                      {t.salons.open}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
