import { requireSuperSession } from "@/lib/auth/super-server";
import { requestMessages } from "@/lib/i18n/server";
import { LogoutButton } from "./LogoutButton";

/** Placeholder dashboard. The real layout follows the approved design preview. */
export default async function SuperDashboardPage() {
  const session = await requireSuperSession();
  const { t } = await requestMessages();
  return (
    <main>
      <h1>{t.superDashboard.title}</h1>
      <p>
        {t.superDashboard.signedInAs} {session.email}
      </p>
      <LogoutButton label={t.superDashboard.logout} />
    </main>
  );
}
