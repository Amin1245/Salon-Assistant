import { z } from "zod";
import { featuresPatchSchema } from "@/lib/tenancy/features";
import { slugSchema } from "./slug";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Use YYYY-MM-DD" })
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), { message: "Invalid date" });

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

export const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(60),
  priceMinor: z.number().int().min(0).max(100_000_000),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/),
  features: featuresPatchSchema.optional(),
});
export type CreatePlanInput = z.infer<typeof createPlanSchema>;
