import { describe, expect, it } from "vitest";
import { parseSeedInput } from "./seed-input";

describe("parseSeedInput", () => {
  it("returns a normalised email and the password", () => {
    expect(
      parseSeedInput({
        SEED_SUPER_ADMIN_EMAIL: " Owner@Example.com ",
        SEED_SUPER_ADMIN_PASSWORD: "a-long-enough-password",
      }),
    ).toEqual({ email: "owner@example.com", password: "a-long-enough-password" });
  });

  it.each([
    [{}],
    [{ SEED_SUPER_ADMIN_EMAIL: "owner@example.com" }],
    [{ SEED_SUPER_ADMIN_EMAIL: "owner@example.com", SEED_SUPER_ADMIN_PASSWORD: "short" }],
    [{ SEED_SUPER_ADMIN_EMAIL: "nope", SEED_SUPER_ADMIN_PASSWORD: "a-long-enough-password" }],
  ])("refuses %j", (env) => {
    expect(() => parseSeedInput(env)).toThrow(/Seed aborted/);
  });
});
