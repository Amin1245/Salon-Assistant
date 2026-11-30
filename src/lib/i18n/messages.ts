import { supportedLanguages, type Language } from "@config/market";

const da = {
  superLogin: {
    title: "Log ind som superadministrator",
    email: "E-mail",
    password: "Adgangskode",
    submit: "Log ind",
    invalid: "Forkert e-mail eller adgangskode.",
    invalidInput: "Skriv en gyldig e-mail og en adgangskode.",
    locked: "For mange forsøg. Prøv igen om lidt.",
    failed: "Noget gik galt. Prøv igen.",
  },
  superDashboard: {
    title: "Superadministrator",
    signedInAs: "Logget ind som",
    logout: "Log ud",
  },
} as const;

type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
export type Messages = Shape<typeof da>;

const en: Messages = {
  superLogin: {
    title: "Sign in as super admin",
    email: "Email",
    password: "Password",
    submit: "Sign in",
    invalid: "Wrong email or password.",
    invalidInput: "Enter a valid email and a password.",
    locked: "Too many attempts. Try again in a moment.",
    failed: "Something went wrong. Please try again.",
  },
  superDashboard: {
    title: "Super admin",
    signedInAs: "Signed in as",
    logout: "Sign out",
  },
};

const catalog: Record<Language, Messages> = { da, en };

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

export function getMessages(language: Language): Messages {
  return catalog[language];
}
