import { describe, expect, it } from "vitest";
import {
  emptyFeatures,
  enabledFeatureList,
  featuresPatchSchema,
  mergeFeatures,
  parseFeatures,
} from "./features";

describe("parseFeatures", () => {
  it("treats anything that is not exactly true as off", () => {
    expect(parseFeatures({ booking: true, sms: "true", email: 1, voice: null, x: true })).toEqual({
      ...emptyFeatures(),
      booking: true,
    });
  });

  it.each([null, undefined, "booking", 42, [true]])("returns all off for %j", (value) => {
    expect(parseFeatures(value)).toEqual(emptyFeatures());
  });
});

describe("featuresPatchSchema", () => {
  it("accepts known keys with booleans", () => {
    expect(featuresPatchSchema.safeParse({ booking: true, sms: false }).success).toBe(true);
  });

  it.each([[{ teleport: true }], [{ booking: "yes" }], [null]])("rejects %j", (value) => {
    expect(featuresPatchSchema.safeParse(value).success).toBe(false);
  });
});

describe("mergeFeatures", () => {
  it("changes only the given keys", () => {
    const current = { ...emptyFeatures(), sms: true };
    expect(mergeFeatures(current, { email: true })).toEqual({ ...current, email: true });
  });
});

describe("enabledFeatureList", () => {
  it("keeps the panel order", () => {
    expect(enabledFeatureList({ ...emptyFeatures(), voice: true, booking: true })).toEqual([
      "booking",
      "voice",
    ]);
  });
});
