import { z } from "zod";
import { supportedLanguages } from "@config/market";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const [y, m, d] = value.split("-").map(Number) as [number, number, number];
    return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === value;
  });

const id = z.string().min(1).max(40);

/**
 * Phone numbers are stored in E.164. A Danish number may be typed with 8 digits and spaces;
 * other countries must start with +. Only digits, spaces, dashes and one leading + are allowed.
 */
export const phoneSchema = z
  .string()
  .trim()
  .max(24)
  .transform((value) => value.replace(/[\s-]/g, ""))
  .transform((value) => (/^\d{8}$/.test(value) ? `+45${value}` : value.replace(/^00/, "+")))
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, { message: "Invalid phone number" }));

export const availabilityQuerySchema = z.object({ serviceId: id, date: isoDate });

export const createBookingSchema = z
  .object({
    serviceId: id,
    /** A staff member, or null for "anyone free". */
    staffId: id.nullable(),
    startsAt: z.iso.datetime({ offset: true }),
    customerName: z.string().trim().min(2).max(80),
    customerPhone: phoneSchema,
    customerEmail: z.email().max(254).optional(),
    language: z.enum(supportedLanguages),
  })
  .strict();
export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const cancelBookingSchema = z.object({ token: z.string().min(20).max(100) }).strict();
