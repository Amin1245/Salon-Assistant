import { localTimeToInstant, isoWeekday } from "@/lib/time/zoned";

export type OpeningWindow = { weekday: number; opensMin: number; closesMin: number };
export type BusyInterval = { start: Date; end: Date };
export type StaffBusy = { staffId: string; busy: BusyInterval[] };
export type Slot = { startsAt: Date; endsAt: Date; staffIds: string[] };

export type AvailabilityInput = {
  date: string;
  timeZone: string;
  openingHours: OpeningWindow[];
  durationMin: number;
  stepMin: number;
  staff: StaffBusy[];
  /** Nothing before this instant is offered (now + lead time). */
  notBefore: Date;
};

const overlaps = (a: BusyInterval, b: BusyInterval) => a.start < b.end && b.start < a.end;

/**
 * Free start times on one local date. A slot is offered when the whole service fits inside one
 * opening window and at least one staff member has nothing overlapping it. Pure and DST-safe:
 * wall-clock times are turned into instants for that exact date.
 */
export function availableSlots(input: AvailabilityInput): Slot[] {
  const weekday = isoWeekday(input.date);
  const windows = input.openingHours
    .filter((window) => window.weekday === weekday)
    .sort((a, b) => a.opensMin - b.opensMin);
  const slots: Slot[] = [];
  const seen = new Set<number>();
  for (const window of windows) {
    for (
      let start = window.opensMin;
      start + input.durationMin <= window.closesMin;
      start += input.stepMin
    ) {
      const startsAt = localTimeToInstant(input.date, start, input.timeZone);
      const endsAt = localTimeToInstant(input.date, start + input.durationMin, input.timeZone);
      if (startsAt < input.notBefore || seen.has(startsAt.getTime())) continue;
      const candidate = { start: startsAt, end: endsAt };
      const staffIds = input.staff
        .filter((member) => !member.busy.some((busy) => overlaps(busy, candidate)))
        .map((member) => member.staffId);
      if (staffIds.length > 0) {
        seen.add(startsAt.getTime());
        slots.push({ startsAt, endsAt, staffIds });
      }
    }
  }
  return slots;
}
