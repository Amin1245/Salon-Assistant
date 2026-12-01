/** Booking rules shared by all salons until salons can change them in their own admin. */
export const bookingDefaults = {
  /** Start times are offered every this many minutes. */
  slotStepMin: 15,
  /** How soon a customer may book, counted from now. */
  minLeadMin: 60,
  /** How far ahead a customer may book. */
  maxDaysAhead: 60,
  /** A customer can cancel online until this long before the start. */
  cancelCutoffMin: 120,
  /** At most this many future bookings per phone number per salon (abuse guard). */
  maxOpenBookingsPerPhone: 3,
} as const;
