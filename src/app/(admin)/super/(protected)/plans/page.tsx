import { requireSuperSession } from "@/lib/auth/super-server";
import { prisma } from "@/lib/prisma";
import { listPlans } from "@/lib/shops/service";
import { adminMessages as t } from "@/lib/i18n/admin-messages";
import { formatMoneyMinor } from "@/lib/format";
import { enabledFeatureList } from "@/lib/tenancy/features";
import { adminLocale, marketDefaults } from "@config/market";
import { Card, PageHeader } from "@/components/admin/ui";
import { NewPlanForm } from "./NewPlanForm";

export default async function PlansPage() {
  // Client navigation re-renders only the page, not the layout, so each page checks the session too.
  await requireSuperSession();
  const plans = await listPlans(prisma);
  return (
    <>
      <PageHeader title={t.plans.title} intro={t.plans.intro} />
      <Card className="overflow-x-auto p-0">
        {plans.length === 0 ? (
          <p className="p-6 text-ink-muted">{t.plans.empty}</p>
        ) : (
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-sm text-ink-muted">
                <th scope="col" className="px-5 py-3 font-medium">
                  {t.plans.name}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {t.plans.price}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {t.plans.included}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {t.plans.salons}
                </th>
              </tr>
            </thead>
            <tbody>
              {plans.map((plan) => {
                const included = enabledFeatureList(plan.features);
                return (
                  <tr key={plan.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3 font-semibold">
                      {plan.name}
                      {plan.active ? null : (
                        <span className="ml-2 text-sm font-normal text-ink-muted">
                          ({t.plans.inactive})
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {formatMoneyMinor(plan.priceMinor, plan.currency, adminLocale)}{" "}
                      <span className="text-sm text-ink-muted">{t.plans.exVat}</span>
                    </td>
                    <td className="px-5 py-3 text-ink-muted">
                      {included.length
                        ? included.map((key) => t.features[key].label).join(", ")
                        : t.salons.none}
                    </td>
                    <td className="px-5 py-3">{plan.shopCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
      <Card>
        <h2 className="m-0 mb-3 text-lg font-semibold">{t.plans.newPlan}</h2>
        <NewPlanForm currency={marketDefaults.currency} />
      </Card>
    </>
  );
}
