import { headers } from "next/headers";
import { getMessages, pickLanguage, type Messages } from "./messages";
import type { Language } from "@config/market";

export async function requestLanguage(): Promise<Language> {
  const h = await headers();
  return pickLanguage(h.get("accept-language"));
}

export async function requestMessages(): Promise<{ language: Language; t: Messages }> {
  const language = await requestLanguage();
  return { language, t: getMessages(language) };
}
