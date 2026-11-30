"use client";

import { useState } from "react";
import { adminMessages as t } from "@/lib/i18n/admin-messages";
import { featureKeys, type FeatureKey, type Features } from "@/lib/tenancy/features";
import { callSuperApi } from "@/components/admin/api";

/**
 * Each switch saves at once. The switch moves right away; if saving fails it moves back.
 * The server's answer is the source of truth for what is on.
 */
export function FeatureToggles({ shopId, initial }: { shopId: string; initial: Features }) {
  const [features, setFeatures] = useState(initial);
  const [pending, setPending] = useState<FeatureKey | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function toggle(key: FeatureKey, value: boolean) {
    // One save at a time. The switches stay focusable (aria-disabled, not disabled) so keyboard focus is kept.
    if (pending !== null) return;
    const previous = features;
    setFeatures({ ...features, [key]: value });
    setPending(key);
    setMessage(null);
    try {
      const { shop } = await callSuperApi<{ shop: { features: Features } }>(
        `/api/super/shops/${shopId}`,
        "PATCH",
        { features: { [key]: value } },
      );
      setFeatures(shop.features);
      setMessage({ kind: "ok", text: `${t.features[key].label}: ${t.features.saved}` });
    } catch (error) {
      setFeatures(previous);
      setMessage({
        kind: "error",
        text: error instanceof Error ? error.message : t.errors.server_error,
      });
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col">
      {featureKeys.map((key) => (
        <label
          key={key}
          className="flex min-h-13 cursor-pointer items-center justify-between gap-4 border-b border-line py-2 last:border-0"
        >
          <span className="flex flex-col">
            <span id={`feature-label-${key}`} className="font-medium">
              {t.features[key].label}
            </span>
            <span id={`feature-hint-${key}`} className="text-sm text-ink-muted">
              {t.features[key].hint}
            </span>
          </span>
          <input
            type="checkbox"
            name={key}
            className="size-5.5 accent-accent"
            checked={features[key]}
            aria-disabled={pending !== null}
            aria-labelledby={`feature-label-${key}`}
            aria-describedby={`feature-hint-${key}`}
            onChange={(event) => void toggle(key, event.target.checked)}
          />
        </label>
      ))}
      <p
        role="status"
        aria-live="polite"
        className={`mt-3 min-h-6 text-sm ${message?.kind === "error" ? "text-danger" : "text-ink-muted"}`}
      >
        {pending ? t.features.saving : message?.text}
      </p>
    </div>
  );
}
