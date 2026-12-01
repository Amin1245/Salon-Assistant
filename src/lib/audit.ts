import { createHmac } from "node:crypto";

/**
 * Keyed one-way hash for personal data (such as a typed email) kept in the audit log.
 * The result is pseudonymous personal data under GDPR, not anonymous: keep the key secret
 * and delete audit rows after the retention period.
 */
export function hashForAudit(value: string, secret: string): string {
  if (secret.length < 32) throw new Error("Audit hash secret must be at least 32 characters");
  return createHmac("sha256", secret).update(value.trim().toLowerCase()).digest("hex");
}

/** Audit rows are kept this long; a cleanup job comes with the retention ticket. */
export const AUDIT_RETENTION_DAYS = 365;

export const auditActions = {
  superLoginSuccess: "super.login.success",
  superLoginFailure: "super.login.failure",
  superLogout: "super.logout",
  shopCreate: "shop.create",
  shopUpdate: "shop.update",
  planCreate: "plan.create",
  domainAdd: "domain.add",
  domainRemove: "domain.remove",
} as const;
