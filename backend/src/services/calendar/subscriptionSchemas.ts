import { z } from "zod";
import { feedUrl } from "../../calendar";
import type { ICalendarSubscriptionInput } from "../../models/calendar";
import { calendarInputSchema } from "./calendarSchemas";

export const calendarSubscriptionInputSchema = calendarInputSchema
  .pick({ name: true, color: true })
  .extend({
    url: z
      .string()
      .trim()
      .max(2000)
      .refine((value) => feedUrl(value) !== null, {
        message: "Enter an https:// or webcal:// address",
      }),
  })
  .strict() satisfies z.ZodType<ICalendarSubscriptionInput>;
