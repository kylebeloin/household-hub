import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z.string().min(12).max(1024);
export const createUserSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z.string().trim().min(1).max(200),
  role: z.enum(["admin", "member"]),
  householdId: z.uuid().nullable(),
});

export const sessionSchema = z
  .object({
    id: z.uuid(),
    exp: z.number().int().positive(),
    version: z.number().int().nonnegative(),
  })
  .strict();
