import type { ReactNode } from "react";
import { requireSuperSession } from "@/lib/auth/super-server";

export const dynamic = "force-dynamic";

export default async function ProtectedSuperLayout({ children }: { children: ReactNode }) {
  await requireSuperSession();
  return <>{children}</>;
}
