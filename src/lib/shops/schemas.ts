import { z } from "zod";
import { featuresPatchSchema } from "@/lib/tenancy/features";
import { slugSchema } from "./slug";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Use YYYY-MM-DD" })
  .refine(
    (value) => {
      // Date.parse rolls impossible dates over (2026-02-30 becomes 2026-03-02), so round-trip instead.
      const [y, m, d] = value.split("-").map(Number) as [number, number, number];
      return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === value;
    },
    { message: "Invalid date" },
  );

export const createShopSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: slugSchema,
  planId: z.string().min(1).max(40).optional(),
  trialEndsOn: isoDate.optional(),
  features: featuresPatchSchema.optional(),
});
export type CreateShopInput = z.infer<typeof createShopSchema>;

export const updateShopSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    features: featuresPatchSchema.optional(),
    status: z.enum(["TRIAL", "ACTIVE", "PAUSED", "SUSPENDED"]).optional(),
    planId: z.string().min(1).max(40).optional(),
    trialEndsOn: isoDate.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update" });
export type UpdateShopInput = z.infer<typeof updateShopSchema>;

/** Money is stored in minor units with two decimals, so only such currencies are accepted. */
function hasTwoDecimals(currency: string): boolean {
  try {
    const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits;
    return digits === 2;
  } catch {
    return false;
  }
}

export const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(60),
  priceMinor: z.number().int().min(0).max(100_000_000),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/)
    .refine(hasTwoDecimals, { message: "Use a currency with two decimals" }),
  features: featuresPatchSchema.optional(),
});
export type CreatePlanInput = z.infer<typeof createPlanSchema>;
