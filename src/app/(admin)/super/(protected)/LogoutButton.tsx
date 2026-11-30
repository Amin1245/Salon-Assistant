"use client";

import { useRouter } from "next/navigation";

export function LogoutButton({ label, className }: { label: string; className?: string }) {
  const router = useRouter();
  async function logout() {
    await fetch("/api/super/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/super/login");
    router.refresh();
  }
  return (
    <button type="button" onClick={logout} className={className}>
      {label}
    </button>
  );
}
