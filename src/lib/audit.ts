import { createHash } from "node:crypto";

/** One-way hash for personal data (such as a typed email) kept in the audit log. */
export function hashForAudit(value: string): string {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

export const auditActions = {
  superLoginSuccess: "super.login.success",
  superLoginFailure: "super.login.failure",
  superLogout: "super.logout",
} as const;
