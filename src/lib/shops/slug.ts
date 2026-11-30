import { z } from "zod";
import { reservedSubdomains } from "@config/hosts";

const reserved: ReadonlySet<string> = new Set([...reservedSubdomains, "www"]);

/** A shop slug becomes its subdomain, so it must be a valid lowercase DNS label that is not reserved. */
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(40)
  .regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/, {
    message: "Use lowercase letters, digits and single hyphens",
  })
  .refine((slug) => !slug.includes("--"), { message: "No double hyphens" })
  .refine((slug) => !reserved.has(slug), { message: "This name is reserved" });

const DANISH: Record<string, string> = { æ: "ae", ø: "oe", å: "aa" };

/** Suggests a slug from a salon name, e.g. "Frisør Østerbro" -> "frisoer-oesterbro". */
export function suggestSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[æøå]/g, (ch) => DANISH[ch] ?? ch)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}
