import { describe, expect, it } from "vitest";
import { availableSlots, type AvailabilityInput } from "./availability";

const tz = "Europe/Copenhagen";
// 2026-12-07 is a Monday (winter time, UTC+1).
const base: AvailabilityInput = {
  date: "2026-12-07",
  timeZone: tz,
  openingHours: [{ weekday: 1, opensMin: 9 * 60, closesMin: 11 * 60 }],
  durationMin: 30,
  stepMin: 30,
  staff: [{ staffId: "a", busy: [] }],
  notBefore: new Date("2026-12-01T00:00:00Z"),
};
const times = (input: AvailabilityInput) =>
  availableSlots(input).map((slot) => slot.startsAt.toISOString().slice(11, 16));

describe("availableSlots", () => {
  it("offers every start where the service fits before closing", () => {
    expect(times(base)).toEqual(["08:00", "08:30", "09:00", "09:30"]);
  });

  it("offers nothing on a closed day", () => {
    expect(times({ ...base, date: "2026-12-08" })).toEqual([]);
  });

  it("skips times that overlap a booking, but not touching ones", () => {
    const busy = [
      { start: new Date("2026-12-07T08:30:00Z"), end: new Date("2026-12-07T09:00:00Z") },
    ];
    expect(times({ ...base, staff: [{ staffId: "a", busy }] })).toEqual([
      "08:00",
      "09:00",
      "09:30",
    ]);
  });

  it("keeps a slot while any staff member is free and lists who", () => {
    const busy = [
      { start: new Date("2026-12-07T08:00:00Z"), end: new Date("2026-12-07T10:00:00Z") },
    ];
    const slots = availableSlots({
      ...base,
      staff: [
        { staffId: "a", busy },
        { staffId: "b", busy: [] },
      ],
    });
    expect(slots).toHaveLength(4);
    expect(slots.every((slot) => slot.staffIds.join() === "b")).toBe(true);
  });

  it("respects the earliest bookable time", () => {
    expect(times({ ...base, notBefore: new Date("2026-12-07T08:45:00Z") })).toEqual([
      "09:00",
      "09:30",
    ]);
  });

  it("does not run a service across a lunch break", () => {
    const openingHours = [
      { weekday: 1, opensMin: 9 * 60, closesMin: 10 * 60 },
      { weekday: 1, opensMin: 10 * 60 + 30, closesMin: 12 * 60 },
    ];
    expect(times({ ...base, openingHours, durationMin: 60 })).toEqual(["08:00", "09:30", "10:00"]);
  });

  it("uses summer time in summer", () => {
    const summer = {
      ...base,
      date: "2027-06-07",
      openingHours: [{ weekday: 1, opensMin: 540, closesMin: 600 }],
    };
    expect(times(summer)).toEqual(["07:00", "07:30"]);
  });

  it("returns nothing when there is no staff", () => {
    expect(times({ ...base, staff: [] })).toEqual([]);
  });
});
