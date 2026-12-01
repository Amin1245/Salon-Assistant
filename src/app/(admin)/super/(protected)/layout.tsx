import type { ReactNode } from "react";
import Link from "next/link";
import { requireSuperSession } from "@/lib/auth/super-server";
import { adminMessages as t } from "@/lib/i18n/admin-messages";
import { LogoutButton } from "./LogoutButton";

export const dynamic = "force-dynamic";

const navLink =
  "flex min-h-11 items-center rounded-lg px-3 text-nav-text no-underline hover:bg-nav-active hover:text-white";

export default async function ProtectedSuperLayout({ children }: { children: ReactNode }) {
  const session = await requireSuperSession();
  return (
    <div className="flex min-h-screen flex-wrap bg-ground font-sans text-ink">
      <nav
        aria-label={t.nav.label}
        className="flex flex-[1_1_220px] flex-col gap-1 bg-nav px-4 py-6 text-nav-text md:max-w-64"
      >
        <div className="px-3 pb-6 font-display text-xl font-semibold text-white">
          {t.superDashboard.title}
        </div>
        <Link href="/super" className={navLink}>
          {t.nav.salons}
        </Link>
        <Link href="/super/plans" className={navLink}>
          {t.nav.plans}
        </Link>
        <div className="grow" />
        <p className="px-3 text-sm">
          {t.superDashboard.signedInAs} {session.email}
        </p>
        <LogoutButton label={t.superDashboard.logout} className={navLink} />
      </nav>
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-6 px-4 py-8 md:px-12">
        {children}
      </main>
    </div>
  );
}
