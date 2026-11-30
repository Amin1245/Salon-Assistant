import type { ReactNode } from "react";
import { requestLanguage } from "@/lib/i18n/server";
import "../globals.css";

/** Public salon sites are bilingual (da/en); the language follows the visitor's browser. */
export default async function SiteRootLayout({ children }: { children: ReactNode }) {
  const language = await requestLanguage();
  return (
    <html lang={language}>
      <body>{children}</body>
    </html>
  );
}
