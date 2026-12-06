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
  })
  .strict()
  .refine(
    (value) => value.color !== undefined || value.timezone !== undefined,
  ) satisfies z.ZodType<IUserSettingsUpdate>;
