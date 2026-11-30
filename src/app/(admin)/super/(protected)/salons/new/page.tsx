import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { serverEnv } from "@/lib/env";
import { listPlans } from "@/lib/shops/service";
import { adminMessages as t } from "@/lib/i18n/admin-messages";
import { Card, PageHeader } from "@/components/admin/ui";
import { NewSalonForm } from "./NewSalonForm";

export default async function NewSalonPage() {
  const plans = (await listPlans(prisma)).filter((plan) => plan.active);
  return (
    <>
      <Link
        href="/super"
        className="inline-flex min-h-11 items-center self-start font-medium text-accent"
      >
        ← {t.salonForm.back}
      </Link>
      <PageHeader title={t.salonForm.title} />
      <Card>
        <NewSalonForm
          plans={plans.map(({ id, name }) => ({ id, name }))}
          rootDomain={serverEnv().PLATFORM_ROOT_DOMAIN}
        />
      </Card>
    </>
  );
}
