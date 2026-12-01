import { describe, expect, it } from "vitest";
import { DomainProviderError, domainProviderFromEnv } from "./provider";

type Call = { url: string; method: string; auth: string | null; body: unknown };

function fakeVercel(routes: Record<string, { status: number; body?: unknown }>) {
  const calls: Call[] = [];
  const fetchImpl = async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      method,
      auth: headers.get("authorization"),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    const path = new URL(url).pathname;
    const route = routes[`${method} ${path}`] ?? {
      status: 404,
      body: { error: { code: "not_found" } },
    };
    return new Response(JSON.stringify(route.body ?? {}), { status: route.status });
  };
  return { calls, fetchImpl };
}

const env = {
  VERCEL_API_TOKEN: "token-abcdefgh",
  VERCEL_PROJECT_ID: "prj_123",
  VERCEL_TEAM_ID: "team_9",
};

describe("domainProviderFromEnv", () => {
  it("returns null until the Vercel keys are set", () => {
    expect(domainProviderFromEnv({})).toBeNull();
    expect(domainProviderFromEnv({ VERCEL_API_TOKEN: "token-abcdefgh" })).toBeNull();
    expect(
      domainProviderFromEnv({ VERCEL_API_TOKEN: "", VERCEL_PROJECT_ID: "prj_123" }),
    ).toBeNull();
    expect(domainProviderFromEnv(env)).not.toBeNull();
  });
});

describe("vercel provider", () => {
  it("adds the domain and a www redirect, with token and team id", async () => {
    const { calls, fetchImpl } = fakeVercel({
      "POST /v10/projects/prj_123/domains": { status: 200, body: {} },
    });
    await domainProviderFromEnv(env, fetchImpl)!.add("mysalon.dk");
    expect(calls).toHaveLength(2);
    expect(calls[0]).toMatchObject({
      method: "POST",
      url: "https://api.vercel.com/v10/projects/prj_123/domains?teamId=team_9",
      auth: "Bearer token-abcdefgh",
      body: { name: "mysalon.dk" },
    });
    expect(calls[1]?.body).toEqual({
      name: "www.mysalon.dk",
      redirect: "mysalon.dk",
      redirectStatusCode: 308,
    });
  });

  it("treats 409 as fine when the domain is already on this project", async () => {
    const { fetchImpl } = fakeVercel({
      "POST /v10/projects/prj_123/domains": { status: 409 },
      "GET /v9/projects/prj_123/domains/mysalon.dk": { status: 200, body: { verified: true } },
      "GET /v9/projects/prj_123/domains/www.mysalon.dk": { status: 200, body: { verified: true } },
    });
    await expect(domainProviderFromEnv(env, fetchImpl)!.add("mysalon.dk")).resolves.toBeUndefined();
  });

  it("reports domain_in_use when another project or account owns it", async () => {
    const { fetchImpl } = fakeVercel({ "POST /v10/projects/prj_123/domains": { status: 409 } });
    await expect(domainProviderFromEnv(env, fetchImpl)!.add("mysalon.dk")).rejects.toEqual(
      new DomainProviderError("domain_in_use"),
    );
  });

  it("maps auth and rate-limit failures to stable codes", async () => {
    const auth = fakeVercel({ "POST /v10/projects/prj_123/domains": { status: 403 } });
    await expect(domainProviderFromEnv(env, auth.fetchImpl)!.add("a.dk")).rejects.toMatchObject({
      code: "provider_auth",
    });
    const limited = fakeVercel({ "POST /v10/projects/prj_123/domains": { status: 429 } });
    await expect(domainProviderFromEnv(env, limited.fetchImpl)!.add("a.dk")).rejects.toMatchObject({
      code: "provider_rate_limited",
    });
  });

  it("checks ownership, asks Vercel to verify, and reads the DNS config", async () => {
    const { calls, fetchImpl } = fakeVercel({
      "GET /v9/projects/prj_123/domains/mysalon.dk": {
        status: 200,
        body: {
          verified: false,
          verification: [
            {
              type: "TXT",
              domain: "_vercel.mysalon.dk",
              value: "vc-domain-verify=x",
              reason: "pending",
            },
          ],
        },
      },
      "POST /v9/projects/prj_123/domains/mysalon.dk/verify": { status: 400, body: { error: {} } },
      "GET /v6/domains/mysalon.dk/config": { status: 200, body: { misconfigured: true } },
    });
    const state = await domainProviderFromEnv(env, fetchImpl)!.check("mysalon.dk");
    expect(state).toEqual({
      verified: false,
      misconfigured: true,
      verification: [{ type: "TXT", domain: "_vercel.mysalon.dk", value: "vc-domain-verify=x" }],
    });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "GET /v9/projects/prj_123/domains/mysalon.dk",
      "POST /v9/projects/prj_123/domains/mysalon.dk/verify",
      "GET /v6/domains/mysalon.dk/config",
    ]);
  });

  it("reports a ready domain", async () => {
    const { fetchImpl } = fakeVercel({
      "GET /v9/projects/prj_123/domains/mysalon.dk": { status: 200, body: { verified: true } },
      "GET /v6/domains/mysalon.dk/config": { status: 200, body: { misconfigured: false } },
    });
    await expect(domainProviderFromEnv(env, fetchImpl)!.check("mysalon.dk")).resolves.toEqual({
      verified: true,
      misconfigured: false,
      verification: [],
    });
  });

  it("rejects a malformed answer instead of trusting it", async () => {
    const { fetchImpl } = fakeVercel({
      "GET /v9/projects/prj_123/domains/mysalon.dk": { status: 200, body: { verified: "yes" } },
    });
    await expect(domainProviderFromEnv(env, fetchImpl)!.check("mysalon.dk")).rejects.toMatchObject({
      code: "provider_error",
    });
  });

  it("removes www and the domain, and ignores 404", async () => {
    const { calls, fetchImpl } = fakeVercel({
      "DELETE /v9/projects/prj_123/domains/mysalon.dk": { status: 200 },
    });
    await domainProviderFromEnv(env, fetchImpl)!.remove("mysalon.dk");
    expect(calls.map((c) => c.method + " " + new URL(c.url).pathname)).toEqual([
      "DELETE /v9/projects/prj_123/domains/www.mysalon.dk",
      "DELETE /v9/projects/prj_123/domains/mysalon.dk",
    ]);
  });
});
