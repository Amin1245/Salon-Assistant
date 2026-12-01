import { describe, expect, it } from "vitest";
import { createBookingSchema, phoneSchema } from "./schemas";

describe("phoneSchema", () => {
  it("normalises Danish and international numbers to E.164", () => {
    expect(phoneSchema.parse("12 34 56 78")).toBe("+4512345678");
    expect(phoneSchema.parse("+45 12-34-56-78")).toBe("+4512345678");
    expect(phoneSchema.parse("0046701234567")).toBe("+46701234567");
  });

  it("rejects anything else", () => {
    for (const bad of [
      "1234",
      "abc",
      "+0123456789",
      "12345678901234567890",
      "+45 1234 5678 ext 2",
    ]) {
      expect(phoneSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe("createBookingSchema", () => {
  const valid = {
    serviceId: "svc",
    staffId: null,
    startsAt: "2026-12-07T09:00:00+01:00",
    customerName: "Test Kunde",
    customerPhone: "12345678",
    language: "da",
  };

  it("accepts a booking for anyone free", () => {
    expect(createBookingSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects unknown fields, bad language and bad email", () => {
    expect(createBookingSchema.safeParse({ ...valid, priceMinor: 0 }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...valid, language: "fa" }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...valid, customerEmail: "nope" }).success).toBe(false);
  });
});
