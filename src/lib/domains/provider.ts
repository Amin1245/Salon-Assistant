import { z } from "zod";
import { isApexDomain } from "./hostname";

/** An ownership record the hosting asks the salon to add (usually TXT on _vercel.<domain>). */
export type VerificationRecord = { type: string; domain: string; value: string };

export type ProviderDomainState = {
  /** The hosting accepts that this project owns the domain. */
  verified: boolean;
  /** DNS does not point at the hosting yet. */
  misconfigured: boolean;
  verification: VerificationRecord[];
};

/** What the domain service needs from the hosting. Vercel today; a fake in tests. */
export interface DomainProvider {
  add(hostname: string): Promise<void>;
  remove(hostname: string): Promise<void>;
  check(hostname: string): Promise<ProviderDomainState>;
}

/** A hosting call failed. `code` is stable and safe to store; no response bodies or tokens. */
export class DomainProviderError extends Error {
  constructor(
    readonly code:
      | "domain_in_use"
      | "provider_auth"
      | "provider_rate_limited"
      | "provider_unreachable"
      | "provider_error",
  ) {
    super(code);
    this.name = "DomainProviderError";
  }
}

const providerEnvSchema = z.object({
  VERCEL_API_TOKEN: z.string().min(10),
  VERCEL_PROJECT_ID: z.string().min(3),
  VERCEL_TEAM_ID: z.string().min(3).optional(),
});

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const VERCEL_API = "https://api.vercel.com";

const verificationSchema = z
  .array(z.object({ type: z.string(), domain: z.string(), value: z.string() }).passthrough())
  .optional();
const projectDomainSchema = z
  .object({ verified: z.boolean(), verification: verificationSchema })
  .passthrough();
const domainConfigSchema = z.object({ misconfigured: z.boolean() }).passthrough();

/**
 * Vercel's project-domain API. Each salon domain is added to the one platform project, plus a
 * www. alias that redirects to it. Vercel issues the HTTPS certificate itself once DNS is right.
 */
export function vercelDomainProvider(
  config: z.infer<typeof providerEnvSchema>,
  fetchImpl: FetchLike = fetch,
): DomainProvider {
  const project = encodeURIComponent(config.VERCEL_PROJECT_ID);
  const query = config.VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(config.VERCEL_TEAM_ID)}` : "";

  async function call(method: string, path: string, body?: unknown): Promise<Response> {
    let response: Response;
    try {
      response = await fetchImpl(`${VERCEL_API}${path}${query}`, {
        method,
        headers: {
          authorization: `Bearer ${config.VERCEL_API_TOKEN}`,
          ...(body === undefined ? {} : { "content-type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      // Network failure or timeout. Turned into a code here so the service never has to guess
      // whether a TypeError came from the network or from a bug.
      throw new DomainProviderError("provider_unreachable");
    }
    if (response.status === 401 || response.status === 403)
      throw new DomainProviderError("provider_auth");
    if (response.status === 429) throw new DomainProviderError("provider_rate_limited");
    return response;
  }

  async function readJson<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
    if (!response.ok) throw new DomainProviderError("provider_error");
    const parsed = schema.safeParse(await response.json().catch(() => undefined));
    if (!parsed.success) throw new DomainProviderError("provider_error");
    return parsed.data;
  }

  async function addOne(name: string, redirect?: string) {
    const body = redirect ? { name, redirect, redirectStatusCode: 308 } : { name };
    const response = await call("POST", `/v10/projects/${project}/domains`, body);
    if (response.ok) return;
    if (response.status === 409) {
      // Already on this project is fine; on another project or account it is not.
      const existing = await call(
        "GET",
        `/v9/projects/${project}/domains/${encodeURIComponent(name)}`,
      );
      if (existing.ok) return;
      throw new DomainProviderError("domain_in_use");
    }
    throw new DomainProviderError("provider_error");
  }

  async function removeOne(name: string) {
    const response = await call(
      "DELETE",
      `/v9/projects/${project}/domains/${encodeURIComponent(name)}`,
    );
    if (!response.ok && response.status !== 404) throw new DomainProviderError("provider_error");
  }

  return {
    async add(hostname) {
      await addOne(hostname);
      // Only an apex gets a www alias; nobody types www.booking.mysalon.dk.
      if (isApexDomain(hostname)) await addOne(`www.${hostname}`, hostname);
    },
    async remove(hostname) {
      if (isApexDomain(hostname)) await removeOne(`www.${hostname}`);
      await removeOne(hostname);
    },
    async check(hostname) {
      const name = encodeURIComponent(hostname);
      let domain = await readJson(
        await call("GET", `/v9/projects/${project}/domains/${name}`),
        projectDomainSchema,
      );
      if (!domain.verified) {
        // Ask Vercel to look for the TXT record now instead of waiting for its own retry.
        const verify = await call("POST", `/v9/projects/${project}/domains/${name}/verify`);
        if (verify.ok) domain = await readJson(verify, projectDomainSchema);
      }
      const dns = await readJson(
        await call("GET", `/v6/domains/${name}/config`),
        domainConfigSchema,
      );
      return {
        verified: domain.verified,
        misconfigured: dns.misconfigured,
        verification: (domain.verification ?? []).map(({ type, domain: d, value }) => ({
          type,
          domain: d,
          value,
        })),
      };
    },
  };
}

/** The configured provider, or null while the Vercel keys are not set (domains then wait). */
export function domainProviderFromEnv(
  source: Record<string, string | undefined> = process.env,
  fetchImpl?: FetchLike,
): DomainProvider | null {
  const parsed = providerEnvSchema.safeParse({
    VERCEL_API_TOKEN: source.VERCEL_API_TOKEN || undefined,
    VERCEL_PROJECT_ID: source.VERCEL_PROJECT_ID || undefined,
    VERCEL_TEAM_ID: source.VERCEL_TEAM_ID || undefined,
  });
  return parsed.success ? vercelDomainProvider(parsed.data, fetchImpl) : null;
}
