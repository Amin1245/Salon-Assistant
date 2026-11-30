"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ShopStatus } from "@prisma/client";
import { adminMessages as t } from "@/lib/i18n/admin-messages";
import { callSuperApi } from "@/components/admin/api";
import { buttonDanger, buttonSecondary } from "@/components/admin/ui";

type Action = { label: string; next: ShopStatus; danger?: boolean; confirm?: string };

/**
 * A paused salon is resumed either on its trial (only while the trial date is still ahead) or as
 * active. The admin picks; we never guess, so a paying salon is not silently turned into a trial.
 */
function actionsFor(status: ShopStatus, trialRunning: boolean): Action[] {
  const actions: Action[] = [];
  if ((status === "PAUSED" || status === "SUSPENDED") && trialRunning) {
    actions.push({ label: t.salonDetail.resume, next: "TRIAL" });
  }
  if (status !== "ACTIVE") actions.push({ label: t.salonDetail.activate, next: "ACTIVE" });
  if (status === "TRIAL" || status === "ACTIVE") {
    actions.push({ label: t.salonDetail.pause, next: "PAUSED", danger: true });
  }
  if (status !== "SUSPENDED") {
    actions.push({
      label: t.salonDetail.suspend,
      next: "SUSPENDED",
      danger: true,
      confirm: t.salonDetail.suspendConfirm,
    });
  }
  return actions;
}

type Props = { shopId: string; status: ShopStatus; trialRunning: boolean };

export function StatusActions({ shopId, status, trialRunning }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(action: Action) {
    if (action.confirm && !window.confirm(action.confirm)) return;
    setPending(true);
    setError(null);
    try {
      await callSuperApi(`/api/super/shops/${shopId}`, "PATCH", { status: action.next });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.server_error);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {actionsFor(status, trialRunning).map((action) => (
          <button
            key={action.next}
            type="button"
            className={action.danger ? buttonDanger : buttonSecondary}
            disabled={pending}
            onClick={() => void change(action)}
          >
            {action.label}
          </button>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
