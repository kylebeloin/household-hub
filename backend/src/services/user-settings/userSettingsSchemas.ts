import { z } from "zod";
import type { IUserSettingsUpdate } from "../../models/user-settings";
import { timezoneSchema } from "../household";

export const userSettingsUpdateSchema = z
  .object({
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .toLowerCase()
      .nullable()
      .optional(),
    timezone: timezoneSchema.nullable().optional(),
    hiddenCalendarIds: z
      .array(z.uuid().transform((id) => id.toLowerCase()))
      .max(100)
      .transform((ids) => [...new Set(ids)])
      .optional(),
  })
  .strict()
  .refine((value) =>
    Object.values(value).some((field) => field !== undefined),
  ) satisfies z.ZodType<IUserSettingsUpdate>;
