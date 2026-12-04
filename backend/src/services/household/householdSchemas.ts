import { z } from "zod";
import { tryCatch } from "../../utils/tryCatch";
import { emailSchema, passwordSchema } from "../auth";

export const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .refine((value) => {
    if (/^[+-]/.test(value)) return false;
    const [, error] = tryCatch(
      () => new Intl.DateTimeFormat("en", { timeZone: value }),
    );
    return !error;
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
