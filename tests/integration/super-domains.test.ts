import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { SUPER_SESSION_COOKIE, signSuperSession } from "@/lib/auth/super-session";
import {
  DomainProviderError,
  type DomainProvider,
  type ProviderDomainState,
} from "@/lib/domains/provider";

let cookieValue: string | undefined;
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === SUPER_SESSION_COOKIE && cookieValue ? { value: cookieValue } : undefined,
  }),
}));

/** In-memory stand-in for Vercel: records calls and returns whatever state the test sets. */
class FakeHosting implements DomainProvider {
  added = new Set<string>();
  calls: string[] = [];
  state: ProviderDomainState = { verified: true, misconfigured: true, verification: [] };
  failWith: DomainProviderError | null = null;
  async add(hostname: string) {
    this.calls.push(`add ${hostname}`);
    if (this.failWith) throw this.failWith;
    this.added.add(hostname);
  }
  async remove(hostname: string) {
    this.calls.push(`remove ${hostname}`);
    if (this.failWith) throw this.failWith;
    this.added.delete(hostname);
  }
  async check(hostname: string) {
    this.calls.push(`check ${hostname}`);
    if (this.failWith) throw this.failWith;
    return this.state;
  }
}

let hosting: FakeHosting | null = null;
vi.mock("@/lib/domains/runtime", () => ({ getDomainProvider: () => hosting }));

const prisma = new PrismaClient();
const SECRET = process.env.SUPER_ADMIN_SESSION_SECRET ?? "";
const domainsRoute = await import("@/app/api/super/shops/[id]/domains/route");
const domainRoute = await import("@/app/api/super/shops/[id]/domains/[domainId]/route");
const checkRoute = await import("@/app/api/super/shops/[id]/domains/[domainId]/check/route");
const cronRoute = await import("@/app/api/cron/domains/route");

let adminId = "";
let shopId = "";
let otherShopId = "";

const req = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request("http://example.com/api/x", {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const shopCtx = (id: string) => ({ params: Promise.resolve({ id }) });
const domainCtx = (id: string, domainId: string) => ({ params: Promise.resolve({ id, domainId }) });

async function add(hostname: string, id = shopId) {
  return domainsRoute.POST(req("POST", { hostname }), shopCtx(id));
}

async function resetDb() {
  await prisma.auditLog.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.shopDomain.deleteMany();
  await prisma.shop.deleteMany();
}

beforeAll(async () => {
  await resetDb();
  await prisma.superAdminUser.deleteMany();
  adminId = (
    await prisma.superAdminUser.create({ data: { email: "owner@example.com", passwordHash: "x" } })
  ).id;
});

beforeEach(async () => {
  await resetDb();
  hosting = new FakeHosting();
  cookieValue = await signSuperSession(
    { userId: adminId, email: "owner@example.com", version: 0 },
    SECRET,
  );
  const base = {
    status: "TRIAL" as const,
    locale: "da-DK",
    currency: "DKK",
    timezone: "Europe/Copenhagen",
  };
  shopId = (await prisma.shop.create({ data: { ...base, name: "Salon", slug: "salon" } })).id;
  otherShopId = (await prisma.shop.create({ data: { ...base, name: "Other", slug: "other" } })).id;
  delete process.env.CRON_SECRET;
});

afterAll(async () => {
  await resetDb();
  await prisma.superAdminUser.deleteMany();
  await prisma.$disconnect();
});

describe("domains API", () => {
  it("requires a super admin session", async () => {
    cookieValue = undefined;
    expect((await domainsRoute.GET(req("GET"), shopCtx(shopId))).status).toBe(401);
    expect((await add("mysalon.dk")).status).toBe(401);
    expect((await domainRoute.DELETE(req("DELETE"), domainCtx(shopId, "x"))).status).toBe(401);
    expect((await checkRoute.POST(req("POST"), domainCtx(shopId, "x"))).status).toBe(401);
    expect(await prisma.shopDomain.count()).toBe(0);
    expect(hosting?.calls).toEqual([]);
  });

  it("adds a domain, registers it with the hosting and shows the DNS records", async () => {
    const response = await add("https://www.MySalon.dk/");
    expect(response.status).toBe(201);
    const { domain } = await response.json();
    expect(domain).toMatchObject({
      hostname: "mysalon.dk",
      status: "waiting_for_dns",
      lastError: null,
    });
    expect(domain.records).toEqual([
      { type: "A", name: "mysalon.dk", value: "76.76.21.21" },
      { type: "CNAME", name: "www.mysalon.dk", value: "cname.vercel-dns.com" },
    ]);
    expect(hosting?.calls).toEqual(["add mysalon.dk", "check mysalon.dk"]);
    const audit = await prisma.auditLog.findFirst({ where: { action: "domain.add" } });
    expect(audit).toMatchObject({ shopId, actor: `super:${adminId}` });
  });

  it("shows the ownership TXT record when the hosting asks for one", async () => {
    hosting!.state = {
      verified: false,
      misconfigured: true,
      verification: [
        { type: "TXT", domain: "_vercel.booking.mysalon.dk", value: "vc-domain-verify=abc" },
      ],
    };
    const { domain } = await (await add("booking.mysalon.dk")).json();
    expect(domain.status).toBe("needs_verification");
    expect(domain.records).toEqual([
      { type: "CNAME", name: "booking.mysalon.dk", value: "cname.vercel-dns.com" },
      { type: "TXT", name: "_vercel.booking.mysalon.dk", value: "vc-domain-verify=abc" },
    ]);
  });

  it("becomes active once DNS is right, and goes back if DNS breaks", async () => {
    const { domain } = await (await add("mysalon.dk")).json();
    hosting!.state = { verified: true, misconfigured: false, verification: [] };
    let checked = await (await checkRoute.POST(req("POST"), domainCtx(shopId, domain.id))).json();
    expect(checked.domain).toMatchObject({ status: "active", records: [] });
    const row = await prisma.shopDomain.findUniqueOrThrow({ where: { id: domain.id } });
    expect(row.dnsVerifiedAt).not.toBeNull();
    expect(row.tlsIssuedAt).not.toBeNull();

    hosting!.state = { verified: true, misconfigured: true, verification: [] };
    checked = await (await checkRoute.POST(req("POST"), domainCtx(shopId, domain.id))).json();
    expect(checked.domain.status).toBe("waiting_for_dns");
  });

  it("refuses bad, platform, duplicate and too many domains", async () => {
    expect((await (await add("not a domain")).json()).error).toBe("invalid_domain");
    expect((await (await add("demo.example.com")).json()).error).toBe("platform_domain");
    expect((await add("mysalon.dk")).status).toBe(201);
    const duplicate = await add("www.mysalon.dk", otherShopId);
    expect(duplicate.status).toBe(409);
    expect((await duplicate.json()).error).toBe("domain_taken");
    expect((await add("b.mysalon.dk")).status).toBe(201);
    expect((await add("c.mysalon.dk")).status).toBe(201);
    const over = await add("d.mysalon.dk");
    expect(over.status).toBe(409);
    expect((await over.json()).error).toBe("domain_limit");
    expect((await add("x.dk", "missing")).status).toBe(404);
  });

  it("saves the domain as not connected without hosting keys, and connects it later", async () => {
    hosting = null;
    const { domain } = await (await add("mysalon.dk")).json();
    expect(domain.status).toBe("not_connected");
    const list = await (await domainsRoute.GET(req("GET"), shopCtx(shopId))).json();
    expect(list.hostingConnected).toBe(false);
    expect((await checkRoute.POST(req("POST"), domainCtx(shopId, domain.id))).status).toBe(503);

    hosting = new FakeHosting();
    const checked = await (await checkRoute.POST(req("POST"), domainCtx(shopId, domain.id))).json();
    expect(checked.domain.status).toBe("waiting_for_dns");
    expect(hosting.calls).toEqual(["add mysalon.dk", "check mysalon.dk"]);
  });

  it("keeps the domain and stores a safe error code when the hosting refuses", async () => {
    hosting!.failWith = new DomainProviderError("domain_in_use");
    const response = await add("mysalon.dk");
    expect(response.status).toBe(201);
    const { domain } = await response.json();
    expect(domain).toMatchObject({ status: "not_connected", lastError: "domain_in_use" });
  });

  it("never lets one salon see, check or remove another salon's domain", async () => {
    const { domain } = await (await add("mysalon.dk")).json();
    expect((await checkRoute.POST(req("POST"), domainCtx(otherShopId, domain.id))).status).toBe(
      404,
    );
    expect(
      (await domainRoute.DELETE(req("DELETE"), domainCtx(otherShopId, domain.id))).status,
    ).toBe(404);
    const list = await (await domainsRoute.GET(req("GET"), shopCtx(otherShopId))).json();
    expect(list.domains).toEqual([]);
    expect(await prisma.shopDomain.count()).toBe(1);
  });

  it("removes the domain from the hosting and the database, with an audit row", async () => {
    const { domain } = await (await add("mysalon.dk")).json();
    const response = await domainRoute.DELETE(req("DELETE"), domainCtx(shopId, domain.id));
    expect(response.status).toBe(204);
    expect(hosting?.calls.at(-1)).toBe("remove mysalon.dk");
    expect(await prisma.shopDomain.count()).toBe(0);
    expect(await prisma.auditLog.count({ where: { action: "domain.remove" } })).toBe(1);
  });

  it("keeps the domain when the hosting refuses to remove it", async () => {
    const { domain } = await (await add("mysalon.dk")).json();
    hosting!.failWith = new DomainProviderError("provider_auth");
    const response = await domainRoute.DELETE(req("DELETE"), domainCtx(shopId, domain.id));
    expect(response.status).toBe(502);
    expect(await prisma.shopDomain.count()).toBe(1);
  });
});

describe("daily domain cron", () => {
  it("is closed without the right secret", async () => {
    expect((await cronRoute.GET(req("GET"))).status).toBe(401);
    process.env.CRON_SECRET = "c".repeat(40);
    expect(
      (await cronRoute.GET(req("GET", undefined, { authorization: "Bearer wrong" }))).status,
    ).toBe(401);
  });

  it("re-checks pending domains and reports how many are active", async () => {
    process.env.CRON_SECRET = "c".repeat(40);
    await add("mysalon.dk");
    await add("b.mysalon.dk");
    hosting!.state = { verified: true, misconfigured: false, verification: [] };
    hosting!.calls = [];
    const response = await cronRoute.GET(
      req("GET", undefined, { authorization: `Bearer ${"c".repeat(40)}` }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ checked: 2, active: 2 });
    expect(hosting!.calls.filter((call) => call.startsWith("check"))).toHaveLength(2);
  });
});
