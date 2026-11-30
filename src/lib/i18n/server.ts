import { headers } from "next/headers";
import { getSiteMessages, pickLanguage, type SiteMessages } from "./messages";
import type { Language } from "@config/market";

export async function requestLanguage(): Promise<Language> {
  const h = await headers();
  return pickLanguage(h.get("accept-language"));
}

export async function requestSiteMessages(): Promise<{ language: Language; t: SiteMessages }> {
  const language = await requestLanguage();
  return { language, t: getSiteMessages(language) };
}
