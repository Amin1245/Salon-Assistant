"use client";

import { useState, type FormEvent } from "react";
import type { DomainStatus, DomainSummary } from "@/lib/domains/service";
import { adminMessages as t } from "@/lib/i18n/admin-messages";
import { adminLocale, marketDefaults } from "@config/market";
import { callSuperApi } from "@/components/admin/api";
import { buttonDanger, buttonPrimary, buttonSecondary, inputClass } from "@/components/admin/ui";

const checkedFormat = new Intl.DateTimeFormat(adminLocale, {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: marketDefaults.timezone,
});
const formatCheckedAt = (iso: string) => checkedFormat.format(new Date(iso));

const badge: Record<DomainStatus, string> = {
  active: "bg-ok-bg text-ok-text",
  waiting_for_dns: "bg-warn-bg text-warn-text",
  needs_verification: "bg-warn-bg text-warn-text",
  not_connected: "bg-off-bg text-off-text",
};

type Props = {
  shopId: string;
  platformHost: string;
  hostingConnected: boolean;
  initial: DomainSummary[];
};

export function DomainsPanel({ shopId, platformHost, hostingConnected, initial }: Props) {
  const [domains, setDomains] = useState(initial);
  const [hostname, setHostname] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const base = `/api/super/shops/${shopId}/domains`;

  async function run(key: string, action: () => Promise<void>) {
    if (busy) return;
    setBusy(key);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.server_error);
    } finally {
      setBusy(null);
    }
  }

  const replace = (domain: DomainSummary) =>
    setDomains((list) => list.map((item) => (item.id === domain.id ? domain : item)));

  function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run("add", async () => {
      const { domain } = await callSuperApi<{ domain: DomainSummary }>(base, "POST", { hostname });
      setDomains((list) => [...list, domain]);
      setHostname("");
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap justify-between gap-2 border-b border-line pb-3">
        <span className="font-medium">{platformHost}</span>
        <span className={`rounded-full px-2.5 py-1 text-sm font-semibold ${badge.active}`}>
          {t.domains.always}
        </span>
      </div>

      {!hostingConnected ? (
        <p className="text-sm text-ink-muted">{t.domains.notConnectedHelp}</p>
      ) : null}

      {domains.map((domain) => (
        <div key={domain.id} className="flex flex-col gap-3 border-b border-line pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">
              {domain.displayName}
              {domain.displayName !== domain.hostname ? (
                <span className="ml-2 text-sm font-normal text-ink-muted">({domain.hostname})</span>
              ) : null}
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-sm font-semibold ${badge[domain.status]}`}
            >
              {t.domains.status[domain.status]}
            </span>
          </div>
          {domain.lastError ? (
            <p role="alert" className="text-sm text-danger">
              {t.errors[domain.lastError as keyof typeof t.errors] ?? t.errors.provider_error}
            </p>
          ) : null}
          {domain.records.length > 0 ? (
            <div className="overflow-x-auto rounded-lg bg-ground p-3">
              <p className="mb-2 text-sm text-ink-muted">{t.domains.recordsIntro}</p>
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="text-ink-muted">
                    <th scope="col" className="py-1 pr-3 font-medium">
                      {t.domains.recordType}
                    </th>
                    <th scope="col" className="py-1 pr-3 font-medium">
                      {t.domains.recordName}
                    </th>
                    <th scope="col" className="py-1 font-medium">
                      {t.domains.recordValue}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {domain.records.map((record) => (
                    <tr key={`${record.type}-${record.name}`}>
                      <td className="py-1 pr-3 font-semibold">{record.type}</td>
                      <td className="py-1 pr-3 break-all">{record.name}</td>
                      <td className="py-1 font-mono break-all">{record.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className={buttonSecondary}
              aria-disabled={busy !== null || !hostingConnected}
              disabled={!hostingConnected}
              onClick={() =>
                void run(`check-${domain.id}`, async () => {
                  const { domain: next } = await callSuperApi<{ domain: DomainSummary }>(
                    `${base}/${domain.id}/check`,
                    "POST",
                  );
                  replace(next);
                })
              }
            >
              {busy === `check-${domain.id}` ? t.domains.checking : t.domains.check}
            </button>
            <button
              type="button"
              className={buttonDanger}
              aria-disabled={busy !== null}
              onClick={() => {
                if (!window.confirm(t.domains.removeConfirm)) return;
                void run(`remove-${domain.id}`, async () => {
                  await callSuperApi(`${base}/${domain.id}`, "DELETE");
                  setDomains((list) => list.filter((item) => item.id !== domain.id));
                });
              }}
            >
              {t.domains.remove}
            </button>
            <span className="text-sm text-ink-muted">
              {t.domains.lastChecked}:{" "}
              {domain.lastCheckedAt ? formatCheckedAt(domain.lastCheckedAt) : t.domains.never}
            </span>
          </div>
        </div>
      ))}

      <form method="post" onSubmit={onAdd} className="flex flex-col gap-1">
        <label htmlFor="domain-input" className="text-sm font-medium">
          {t.domains.addLabel}
        </label>
        <span className="flex flex-wrap gap-2">
          <input
            id="domain-input"
            className={`${inputClass} flex-[1_1_200px]`}
            name="hostname"
            required
            maxLength={260}
            placeholder={t.domains.addPlaceholder}
            value={hostname}
            onChange={(event) => setHostname(event.target.value)}
          />
          <button type="submit" className={buttonPrimary} aria-disabled={busy !== null}>
            {t.domains.add}
          </button>
        </span>
      </form>
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-danger">
        {error}
      </p>
    </div>
  );
}
