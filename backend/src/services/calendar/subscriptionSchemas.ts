import { z } from "zod";
import { feedUrl } from "../../calendar";
import type { ICalendarSubscriptionInput } from "../../models/calendar";
import { calendarInputSchema } from "./calendarSchemas";

const attendeesSchema = z
  .array(z.uuid().toLowerCase())
  .max(50)
  .transform((ids) => [...new Set(ids)]);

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
    attendeeUserIds: attendeesSchema.optional(),
  })
  .strict() satisfies z.ZodType<ICalendarSubscriptionInput>;

export const calendarSubscriptionUpdateSchema = z.strictObject({
  attendeeUserIds: attendeesSchema,
});
