"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { adminMessages as t } from "@/lib/i18n/admin-messages";
import { callSuperApi } from "@/components/admin/api";
import { buttonPrimary, inputClass, labelClass } from "@/components/admin/ui";

type Props = {
  shopId: string;
  plans: { id: string; name: string }[];
  planId: string | null;
  trialEndsOn: string | null;
};

export function PlanTrialForm({ shopId, plans, planId, trialEndsOn }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const nextPlan = String(form.get("planId") ?? "");
    const nextTrial = String(form.get("trialEndsOn") ?? "");
    const body: Record<string, unknown> = {};
    if (nextPlan && nextPlan !== planId) body.planId = nextPlan;
    if (nextTrial !== (trialEndsOn ?? "")) body.trialEndsOn = nextTrial || null;
    if (Object.keys(body).length === 0) {
      setMessage({ kind: "ok", text: t.salonDetail.saved });
      return;
    }
    setPending(true);
    setMessage(null);
    try {
      await callSuperApi(`/api/super/shops/${shopId}`, "PATCH", body);
      setMessage({ kind: "ok", text: t.salonDetail.saved });
      router.refresh();
    } catch (err) {
      setMessage({
        kind: "error",
        text: err instanceof Error ? err.message : t.errors.server_error,
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <form method="post" onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className={labelClass}>
        {t.salonForm.plan}
        <select className={inputClass} name="planId" defaultValue={planId ?? ""}>
          {planId === null ? <option value="">{t.salons.noPlan}</option> : null}
          {plans.map((plan) => (
            <option key={plan.id} value={plan.id}>
              {plan.name}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-col gap-1">
        <label className={labelClass}>
          {t.salonForm.trialEnds}
          <input
            className={inputClass}
            type="date"
            name="trialEndsOn"
            defaultValue={trialEndsOn ?? ""}
            aria-describedby="trial-hint"
          />
        </label>
        <span id="trial-hint" className="text-sm text-ink-muted">
          {t.salonDetail.paymentsLater}
        </span>
      </div>
      <p
        role="status"
        aria-live="polite"
        className={`min-h-6 text-sm ${message?.kind === "error" ? "text-danger" : "text-ink-muted"}`}
      >
        {message?.text}
      </p>
      <button type="submit" className={`${buttonPrimary} self-start`} disabled={pending}>
        {t.salonDetail.save}
      </button>
    </form>
  );
}
