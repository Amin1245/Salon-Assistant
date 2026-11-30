"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { adminMessages as t } from "@/lib/i18n/admin-messages";
import { suggestSlug } from "@/lib/shops/slug";
import { callSuperApi } from "@/components/admin/api";
import { buttonPrimary, inputClass, labelClass } from "@/components/admin/ui";

type Props = { plans: { id: string; name: string }[]; rootDomain: string };

export function NewSalonForm({ plans, rootDomain }: Props) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const planId = String(form.get("planId") ?? "");
    const trialEndsOn = String(form.get("trialEndsOn") ?? "");
    setPending(true);
    setError(null);
    try {
      const { shop } = await callSuperApi<{ shop: { id: string } }>("/api/super/shops", "POST", {
        name,
        slug,
        ...(planId ? { planId } : {}),
        ...(trialEndsOn ? { trialEndsOn } : {}),
      });
      router.push(`/super/salons/${shop.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.server_error);
      setPending(false);
    }
  }

  return (
    <form method="post" onSubmit={onSubmit} className="flex max-w-xl flex-col gap-5">
      <label className={labelClass}>
        {t.salonForm.name}
        <input
          className={inputClass}
          name="name"
          required
          minLength={2}
          maxLength={80}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (!slugEdited) setSlug(suggestSlug(event.target.value));
          }}
        />
      </label>
      <div className="flex flex-col gap-1">
        <label className={labelClass}>
          {t.salonForm.slug}
          <span className="flex items-center gap-2">
            <input
              className={inputClass}
              name="slug"
              required
              minLength={2}
              maxLength={40}
              aria-describedby="slug-hint"
              pattern="[a-z0-9]([a-z0-9\-]*[a-z0-9])?"
              value={slug}
              onChange={(event) => {
                setSlugEdited(true);
                setSlug(event.target.value.toLowerCase());
              }}
            />
            <span className="whitespace-nowrap text-ink-muted">.{rootDomain}</span>
          </span>
        </label>
        <span id="slug-hint" className="text-sm text-ink-muted">
          {t.salonForm.slugHint}
        </span>
      </div>
      <label className={labelClass}>
        {t.salonForm.plan}
        <select className={inputClass} name="planId" defaultValue="">
          <option value="">{t.salons.noPlan}</option>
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
            aria-describedby="trial-hint"
          />
        </label>
        <span id="trial-hint" className="text-sm text-ink-muted">
          {t.salonForm.trialHint}
        </span>
      </div>
      {error ? (
        <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-danger">
          {error}
        </p>
      ) : null}
      <button type="submit" className={`${buttonPrimary} self-start`} disabled={pending}>
        {t.salonForm.create}
      </button>
    </form>
  );
}
