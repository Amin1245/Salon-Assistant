import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requestLanguage } from "@/lib/i18n/server";
import "./globals.css";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const language = await requestLanguage();
  return (
    <html lang={language}>
      <body>{children}</body>
    </html>
  );
}
