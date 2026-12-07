import { z } from "zod";
import type {
  CalendarEventInput,
  ICalendarEventRange,
  ICalendarInput,
  ICalendarUpdate,
  OccurrenceInput,
} from "../../models/calendar";
import { timezoneSchema } from "../household";
import { formatRecurrenceRule, parseRecurrenceRule } from "./recurrenceRule";

/** The longest range one event query may cover; a month grid needs six weeks. */
export const maxEventRangeDays = 62;

const idSchema = z.uuid().transform((id) => id.toLowerCase());
const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .toLowerCase();
const instantSchema = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value).toISOString());
const dateSchema = z.iso.date();
const nonEmpty = (value: object) =>
  Object.values(value).some((field) => field !== undefined);

/** The supported RRULE subset, normalized to upper case and a fixed part order. */
export const recurrenceRuleSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .transform((value, context) => {
    const parts = parseRecurrenceRule(value);
    if (parts) return formatRecurrenceRule(parts);
    context.addIssue({ code: "custom", message: "Unsupported RRULE" });
    return z.NEVER;
  });

/** A recurring event needs a zone, and its UNTIL must be a date when all-day and a UTC time otherwise. */
function recurrenceFits(value: {
  allDay: boolean;
  rrule?: string | null;
  timezone?: string;
}): boolean {
  if (!value.rrule) return true;
  const until = /UNTIL=([0-9TZ]+)/.exec(value.rrule)?.[1];
  return (
    value.timezone !== undefined &&
    (until === undefined || until.includes("T") !== value.allDay)
  );
}

export const calendarInputSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    color: colorSchema,
    ownerUserId: idSchema.nullable().optional(),
  })
  .strict() satisfies z.ZodType<ICalendarInput>;

export const calendarUpdateSchema = calendarInputSchema
  .partial()
  .refine(nonEmpty) satisfies z.ZodType<ICalendarUpdate>;

const eventFields = {
  calendarId: idSchema,
  title: z.string().trim().min(1).max(200),
  location: z
    .string()
    .trim()
    .max(500)
    .transform((value) => value || null)
    .nullable()
    .optional(),
  timezone: timezoneSchema.optional(),
  rrule: recurrenceRuleSchema.nullable().optional(),
  attendeeUserIds: z
    .array(idSchema)
    .max(50)
    .transform((ids) => [...new Set(ids)])
    .optional(),
};

export const calendarEventInputSchema = z.discriminatedUnion("allDay", [
  z
    .strictObject({
      ...eventFields,
      allDay: z.literal(false),
      startsAt: instantSchema,
      endsAt: instantSchema,
    })
    .refine((value) => value.endsAt > value.startsAt)
    .refine(recurrenceFits),
  z
    .strictObject({
      ...eventFields,
      allDay: z.literal(true),
      startDate: dateSchema,
      endDate: dateSchema,
    })
    .refine((value) => value.endDate > value.startDate)
    .refine(recurrenceFits),
]) satisfies z.ZodType<CalendarEventInput>;

export const occurrenceInputSchema = z.discriminatedUnion("allDay", [
  z
    .strictObject({
      title: eventFields.title,
      location: eventFields.location,
      allDay: z.literal(false),
      startsAt: instantSchema,
      endsAt: instantSchema,
    })
    .refine((value) => value.endsAt > value.startsAt),
  z
    .strictObject({
      title: eventFields.title,
      location: eventFields.location,
      allDay: z.literal(true),
      startDate: dateSchema,
      endDate: dateSchema,
    })
    .refine((value) => value.endDate > value.startDate),
]) satisfies z.ZodType<OccurrenceInput>;

/** An occurrence's `originalStart`: a date, or a UTC instant normalized to milliseconds. */
export const occurrenceKeySchema = z.union([
  dateSchema,
  z.iso.datetime().transform((value) => new Date(value).toISOString()),
]);

export const calendarEventRangeSchema = z
  .strictObject({
    from: instantSchema,
    to: instantSchema,
    calendarIds: z
      .string()
      .transform((value) => value.split(","))
      .pipe(z.array(idSchema).min(1).max(50))
      .optional(),
  })
  .refine((value) => value.to > value.from)
  .refine(
    (value) =>
      Date.parse(value.to) - Date.parse(value.from) <=
      maxEventRangeDays * 86_400_000,
  ) satisfies z.ZodType<ICalendarEventRange>;
