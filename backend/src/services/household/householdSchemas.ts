import { z } from "zod";
import { emailSchema, passwordSchema } from "../auth";

const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .refine((value) => {
    if (/^[+-]/.test(value)) return false;
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  });

export const householdInputSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    timezone: timezoneSchema,
  })
  .strict();

export const householdUpdateSchema = householdInputSchema
  .partial()
  .refine((value) => value.name !== undefined || value.timezone !== undefined);

export const householdMemberInputSchema = z
  .object({
    email: emailSchema,
    displayName: z.string().trim().min(1).max(200),
    password: passwordSchema,
  })
  .strict();
