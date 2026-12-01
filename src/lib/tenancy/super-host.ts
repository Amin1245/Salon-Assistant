import { resolveHost } from "./resolve-host";

const SUPER_PATH = /^\/(api\/)?super(\/|$)/;

/** The super admin area is served only on the platform host itself, never on shop domains. */
export function isSuperAdminRequestAllowed(
  pathname: string,
  rawHost: string | null,
  platformRootDomain: string,
): boolean {
  if (!SUPER_PATH.test(pathname)) return true;
  return resolveHost(rawHost, platformRootDomain).type === "platform";
}
