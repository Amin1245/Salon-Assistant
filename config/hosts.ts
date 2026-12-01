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

/**
 * DNS records a salon adds at its own DNS provider so its domain points at the hosting (Vercel).
 * Values from Vercel's documentation; change them here if the hosting changes.
 */
export const hostingDnsTargets = {
  /** For an apex domain such as mysalon.dk. */
  apexA: "76.76.21.21",
  /** For a subdomain such as booking.mysalon.dk, and for www. */
  cname: "cname.vercel-dns.com",
} as const;

/**
 * Suffixes a salon can never connect as its own domain: the hosting's own names and names that
 * never resolve publicly.
 */
export const blockedCustomDomainSuffixes = [
  "vercel.app",
  "vercel.com",
  "vercel-dns.com",
  "now.sh",
  "localhost",
  "local",
  "internal",
  "test",
  "example",
  "invalid",
] as const;
