/** Market defaults for new shops. Read from here, never hard-coded in app code. */
export const marketDefaults = {
  locale: "da-DK",
  currency: "DKK",
  country: "DK",
  timezone: "Europe/Copenhagen",
} as const;

/** Number and date formatting inside the English-only admin panels. */
export const adminLocale = "en-DK";

/** UI languages supported from day one. The first entry is the default. */
export const supportedLanguages = ["da", "en"] as const;
export type Language = (typeof supportedLanguages)[number];
