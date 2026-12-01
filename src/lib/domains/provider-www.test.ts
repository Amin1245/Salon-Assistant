import { describe, expect, it } from "vitest";
import { domainProviderFromEnv } from "./provider";

const env = { VERCEL_API_TOKEN: "token-abcdefgh", VERCEL_PROJECT_ID: "prj_123" };

function recorder() {
  const calls: string[] = [];
  const fetchImpl = async (url: string, init?: RequestInit) => {
    const body = init?.body ? (JSON.parse(String(init.body)) as { name: string }).name : "";
    calls.push(`${init?.method ?? "GET"} ${new URL(url).pathname} ${body}`.trim());
    return new Response("{}", { status: 200 });
  };
  return { calls, fetchImpl };
}

describe("www alias", () => {
  it("is not added or removed for a subdomain", async () => {
    const { calls, fetchImpl } = recorder();
    const provider = domainProviderFromEnv(env, fetchImpl)!;
    await provider.add("booking.mysalon.dk");
    await provider.remove("booking.mysalon.dk");
    expect(calls).toEqual([
      "POST /v10/projects/prj_123/domains booking.mysalon.dk",
      "DELETE /v9/projects/prj_123/domains/booking.mysalon.dk",
    ]);
  });
});
