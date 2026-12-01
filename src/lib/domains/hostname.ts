import { domainToASCII } from "node:url";
import { blockedCustomDomainSuffixes } from "@config/hosts";
import { normalizeHost } from "@/lib/tenancy/resolve-host";

export type CustomDomainError = "invalid_domain" | "platform_domain";

/**
 * Turns what an admin typed ("https://www.Frisør-Ærø.dk/") into the stored hostname
 * ("xn--frisr-r-0xa1j.dk"): lowercase ASCII (punycode), no scheme, path, port or leading "www.".
 * Domains under the platform's own root domain are refused: those are salon subdomains already.
 */
export function parseCustomDomain(
  input: string,
  platformRootDomain: string,
): { ok: true; hostname: string } | { ok: false; error: CustomDomainError } {
  let value = input.trim().toLowerCase();
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  value = value.split(/[/?#]/, 1)[0] ?? "";
  if (value.includes("@")) return { ok: false, error: "invalid_domain" };
  const ascii = domainToASCII(value);
  const host = normalizeHost(ascii);
  if (!host || host.includes(":")) return { ok: false, error: "invalid_domain" };
  const bare = host.startsWith("www.") ? host.slice(4) : host;
  if (bare.split(".").length < 2 || bare.startsWith("www.")) {
    return { ok: false, error: "invalid_domain" };
  }
  if (
    blockedCustomDomainSuffixes.some((suffix) => bare === suffix || bare.endsWith(`.${suffix}`))
  ) {
    return { ok: false, error: "invalid_domain" };
  }
  const root = normalizeHost(platformRootDomain);
  if (root && (bare === root || bare.endsWith(`.${root}`))) {
    return { ok: false, error: "platform_domain" };
  }
  return { ok: true, hostname: bare };
}

/**
 * True when the hostname is a registrable apex (two labels, such as mysalon.dk), which needs an
 * A record; deeper names use a CNAME. Good for .dk and .com; multi-part suffixes (.co.uk) would
 * need the public suffix list, which the Danish launch does not need.
 */
export function isApexDomain(hostname: string): boolean {
  return hostname.split(".").length === 2;
}
