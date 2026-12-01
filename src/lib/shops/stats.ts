import { localDate } from "@/lib/time/zoned";
import type { ShopSummary } from "./service";

export type SalonStats = { active: number; trial: number; endingSoon: number; paused: number };

/** Counts for the salons overview. "Ending soon" means the last trial day is within the next 7 days. */
export function salonStats(
  shops: Pick<ShopSummary, "status" | "trialEndsOn">[],
  now: Date,
  timeZone: string,
): SalonStats {
  const today = localDate(now, timeZone);
  const inAWeek = localDate(new Date(now.getTime() + 7 * 86_400_000), timeZone);
  return {
    active: shops.filter((s) => s.status === "ACTIVE").length,
    trial: shops.filter((s) => s.status === "TRIAL").length,
    endingSoon: shops.filter(
      (s) =>
        s.status === "TRIAL" &&
        s.trialEndsOn !== null &&
        s.trialEndsOn >= today &&
        s.trialEndsOn <= inAWeek,
    ).length,
    paused: shops.filter((s) => s.status === "PAUSED" || s.status === "SUSPENDED").length,
  };
}
