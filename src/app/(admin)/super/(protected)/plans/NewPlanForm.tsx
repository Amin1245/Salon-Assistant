"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { adminMessages as t } from "@/lib/i18n/admin-messages";
import { featureKeys } from "@/lib/tenancy/features";
import { parseMajorToMinor } from "@/lib/format";
import { callSuperApi } from "@/components/admin/api";
import { buttonPrimary, inputClass, labelClass } from "@/components/admin/ui";

export function NewPlanForm({ currency }: { currency: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const priceMinor = parseMajorToMinor(String(form.get("price") ?? ""));
    if (priceMinor === null) {
      setError(t.errors.invalid_request);
      return;
    }
    const features = Object.fromEntries(featureKeys.map((key) => [key, form.get(key) === "on"]));
    setPending(true);
    setError(null);
    try {
      await callSuperApi("/api/super/plans", "POST", {
        name: String(form.get("name") ?? ""),
        priceMinor,
        currency,
        features,
      });
      formElement.reset();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.server_error);
    } finally {
      setPending(false);
    }
  }

  return (
    <form method="post" onSubmit={onSubmit} className="flex max-w-xl flex-col gap-5">
      <label className={labelClass}>
        {t.plans.name}
        <input className={inputClass} name="name" required minLength={2} maxLength={60} />
      </label>
      <div className="flex flex-col gap-1">
        <label className={labelClass}>
          {t.plans.price} ({currency})
          <input
            className={inputClass}
            name="price"
            required
            inputMode="decimal"
            pattern="\d{1,6}([.,]\d{1,2})?"
            aria-describedby="price-hint"
          />
        </label>
        <span id="price-hint" className="text-sm text-ink-muted">
          {t.plans.priceHint}
        </span>
      </div>
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-1 text-sm font-medium">{t.plans.included}</legend>
        {featureKeys.map((key) => (
          <label key={key} className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name={key} className="size-5 accent-accent" />
            {t.features[key].label}
          </label>
        ))}
      </fieldset>
      {error ? (
        <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-danger">
          {error}
        </p>
      ) : null}
      <button type="submit" className={`${buttonPrimary} self-start`} disabled={pending}>
        {t.plans.create}
      </button>
    </form>
  );
}
