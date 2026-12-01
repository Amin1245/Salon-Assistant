import { describe, expect, it } from "vitest";
import { domainProviderFromEnv } from "./provider";

const env = { VERCEL_API_TOKEN: "token-abcdefgh", VERCEL_PROJECT_ID: "prj_123" };

describe("network failures", () => {
  it("become provider_unreachable, for network errors and timeouts alike", async () => {
    const network = domainProviderFromEnv(env, async () => {
      throw new TypeError("fetch failed");
    })!;
    await expect(network.check("mysalon.dk")).rejects.toMatchObject({
      code: "provider_unreachable",
    });
    const timeout = domainProviderFromEnv(env, async () => {
      throw new DOMException("The operation timed out.", "TimeoutError");
    })!;
    await expect(timeout.add("mysalon.dk")).rejects.toMatchObject({ code: "provider_unreachable" });
  });
});
