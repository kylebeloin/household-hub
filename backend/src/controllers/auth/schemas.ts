import { z } from "zod";
import type { ICredentials } from "./types";
import { passwordSchema } from "../../services/auth";

export const credentialsSchema = z.object({
  email: z.string().max(254),
  password: z.string().min(1).max(1024),
}) satisfies z.ZodType<ICredentials>;

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1).max(1024),
    newPassword: passwordSchema,
  })
  .strict();
