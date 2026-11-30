import { reservedSubdomains } from "@config/hosts";

export type HostResolution =
  | { type: "platform" }
  | { type: "subdomain"; key: string }
  | { type: "custom"; key: string }
  | { type: "unknown" };

const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const reserved: ReadonlySet<string> = new Set(reservedSubdomains);

/** Lowercases, trims, drops a port and a trailing dot. Returns null for anything that is not a hostname. */
export function normalizeHost(rawHost: string | null | undefined): string | null {
  if (typeof rawHost !== "string") return null;
  let host = rawHost.trim().toLowerCase();
  if (host.length === 0 || host.length > 260) return null;
  if (host.startsWith("[")) return null; // IPv6 literal: never a shop
  const colon = host.indexOf(":");
  if (colon !== -1) {
    const port = host.slice(colon + 1);
    if (!/^\d{1,5}$/.test(port)) return null;
    host = host.slice(0, colon);
  }
  if (host.endsWith(".")) host = host.slice(0, -1);
  const labels = host.split(".");
  if (labels.length < 2 || !labels.every((label) => LABEL.test(label))) return null;
  if (labels.every((label) => /^\d+$/.test(label))) return null; // IPv4 literal
  return host;
}

/**
 * Decides which shop (if any) a request is for, from its Host header.
 * Pure: the database lookup by key happens elsewhere. Never throws.
 * A leading `www.` is stripped, so custom domains are stored without it.
 */
export function resolveHost(
  rawHost: string | null | undefined,
  platformRootDomain: string,
): HostResolution {
  const host = normalizeHost(rawHost);
  const root = normalizeHost(platformRootDomain);
  if (!host || !root) return { type: "unknown" };

  const bare = host.startsWith("www.") ? host.slice(4) : host;
  if (bare === root) return { type: "platform" };

  const suffix = `.${root}`;
  if (bare.endsWith(suffix)) {
    const sub = bare.slice(0, -suffix.length);
    if (sub.includes(".") || reserved.has(sub)) return { type: "unknown" };
    return { type: "subdomain", key: sub };
  }

  return { type: "custom", key: bare };
}
