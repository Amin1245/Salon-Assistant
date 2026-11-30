/**
 * Subdomains of the platform root domain that can never belong to a shop.
 * `www` is handled separately (stripped), so it is not listed here.
 */
export const reservedSubdomains = [
  "admin",
  "api",
  "app",
  "call",
  "mail",
  "static",
  "status",
  "super",
] as const;
