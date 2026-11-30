/**
 * Formats integer minor units (øre, cents) as money, without floating-point arithmetic on the amount.
 * Assumes a currency with two decimals; plans only accept such currencies (see createPlanSchema).
 */
export function formatMoneyMinor(minor: number, currency: string, locale: string): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const whole = Math.trunc(abs / 100);
  const fraction = String(abs % 100).padStart(2, "0");
  // Intl only formats the already-split decimal string, so no rounding happens here.
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(
    Number(`${sign}${whole}.${fraction}`),
  );
}

/**
 * Parses a typed amount like "299", "299.5" or "299,50" into integer minor units, using string
 * arithmetic only. Returns null for anything else (negative, more than two decimals, letters).
 * At most 999999.99, which stays inside the plan schema's limit of 100 000 000 minor units.
 */
export function parseMajorToMinor(input: string): number | null {
  const match = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? "").padEnd(2, "0"));
  return whole * 100 + fraction;
}
