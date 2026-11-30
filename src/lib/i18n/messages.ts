import { supportedLanguages, type Language } from "@config/market";

/** Text for the public salon sites, which are bilingual. Admin text lives in admin-messages.ts. */
const da = {
  common: {
    languageName: "Dansk",
  },
} as const;

type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
export type SiteMessages = Shape<typeof da>;

const en: SiteMessages = {
  common: {
    languageName: "English",
  },
};

const catalog: Record<Language, SiteMessages> = { da, en };

/** Picks the first supported language from an Accept-Language header, else the default (first) one. */
export function pickLanguage(acceptLanguage: string | null | undefined): Language {
  const preferred = (acceptLanguage ?? "")
    .split(",")
    .map((part) => part.split(";")[0]?.trim().slice(0, 2).toLowerCase());
  for (const code of preferred) {
    const match = supportedLanguages.find((lang) => lang === code);
    if (match) return match;
  }
  return supportedLanguages[0];
}

export function getSiteMessages(language: Language): SiteMessages {
  return catalog[language];
}
