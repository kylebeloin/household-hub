import { z } from "zod";
import { isValidTimeZone } from "../../utils/timezone";
import { emailSchema, passwordSchema } from "../auth";

export const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .refine(isValidTimeZone);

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

export const householdMemberUpdateSchema = z
  .object({
    displayName: z.string().trim().min(1).max(200).optional(),
    role: z.enum(["admin", "member"]).optional(),
  })
  .strict()
  .refine(
    (value) => value.displayName !== undefined || value.role !== undefined,
  );

export const householdMemberPasswordSchema = z
  .object({ password: passwordSchema })
  .strict();
