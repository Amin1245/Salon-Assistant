import type { ReactNode } from "react";
import type { ShopStatus } from "@prisma/client";
import { adminMessages as t } from "@/lib/i18n/admin-messages";

/** Shared admin building blocks. All colours and sizes come from the design tokens. */
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-surface p-6 ${className}`}>
      {children}
    </section>
  );
}

export function PageHeader({
  title,
  intro,
  actions,
}: {
  title: string;
  intro?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="m-0 font-display text-3xl font-semibold">{title}</h1>
        {intro ? <p className="mt-1 text-ink-muted">{intro}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </div>
  );
}

const statusStyle: Record<ShopStatus, string> = {
  ACTIVE: "bg-ok-bg text-ok-text",
  TRIAL: "bg-warn-bg text-warn-text",
  PAUSED: "bg-off-bg text-off-text",
  SUSPENDED: "bg-danger-bg text-danger",
};

export function StatusBadge({
  status,
  trialEndsOn,
}: {
  status: ShopStatus;
  trialEndsOn?: string | null;
}) {
  const label =
    status === "TRIAL" && trialEndsOn ? `${t.status.trialUntil} ${trialEndsOn}` : t.status[status];
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-1 text-sm font-semibold ${statusStyle[status]}`}
    >
      {label}
    </span>
  );
}

export const buttonPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent px-5 font-semibold text-white hover:bg-accent-strong disabled:opacity-60";
export const buttonSecondary =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-line-strong bg-surface px-5 font-semibold text-ink hover:bg-ground disabled:opacity-60";
export const buttonDanger =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-danger bg-surface px-5 font-semibold text-danger hover:bg-danger-bg disabled:opacity-60";
export const inputClass =
  "min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-base text-ink";
export const labelClass = "flex flex-col gap-1 text-sm font-medium text-ink";
