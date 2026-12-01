import { z } from "zod";

/** Every switchable feature of a salon. The order is the order shown in the admin panel. */
export const featureKeys = [
  "booking",
  "calendar",
  "sms",
  "email",
  "voice",
  "salonAdmin",
  "analytics",
] as const;

export type FeatureKey = (typeof featureKeys)[number];
export type Features = Record<FeatureKey, boolean>;

export const featureKeySchema = z.enum(featureKeys);

/** A partial update: only known keys, only booleans. Unknown keys are rejected. */
export const featuresPatchSchema = z
  .object(Object.fromEntries(featureKeys.map((key) => [key, z.boolean().optional()])))
  .strict() as unknown as z.ZodType<Partial<Features>>;

export function emptyFeatures(): Features {
  return Object.fromEntries(featureKeys.map((key) => [key, false])) as Features;
}

/**
 * Reads the JSON stored in the database. Anything missing, unknown or not a boolean counts as off,
 * so a corrupted value can never switch a feature on.
 */
export function parseFeatures(stored: unknown): Features {
  const result = emptyFeatures();
  if (stored === null || typeof stored !== "object" || Array.isArray(stored)) return result;
  for (const key of featureKeys) {
    result[key] = (stored as Record<string, unknown>)[key] === true;
  }
  return result;
}

export function mergeFeatures(current: Features, patch: Partial<Features>): Features {
  const next = { ...current };
  for (const key of featureKeys) {
    const value = patch[key];
    if (typeof value === "boolean") next[key] = value;
  }
  return next;
}

export function enabledFeatureList(features: Features): FeatureKey[] {
  return featureKeys.filter((key) => features[key]);
}
