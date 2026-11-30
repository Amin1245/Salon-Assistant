"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Messages } from "@/lib/i18n/messages";

type Props = { t: Messages["superLogin"] };

export function LoginForm({ t }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/super/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      if (response.ok) {
        router.replace("/super");
        router.refresh();
        return;
      }
      setError(response.status === 429 ? t.locked : response.status === 401 ? t.invalid : t.failed);
    } catch {
      setError(t.failed);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <label>
        {t.email}
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label>
        {t.password}
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {error ? <p role="alert">{error}</p> : null}
      <button type="submit" disabled={pending}>
        {t.submit}
      </button>
    </form>
  );
}
