import { z } from "zod";

export const CalendarSource = {
  Local: "local",
  External: "external",
} as const;

export type CalendarSource =
  (typeof CalendarSource)[keyof typeof CalendarSource];

export interface ICalendar {
  id: string;
  householdId: string;
  /** A personal calendar's owner; `null` for a shared one. */
  ownerUserId: string | null;
  name: string;
  color: string;
  source: CalendarSource;
  readOnly: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ICalendarInput {
  name: string;
  color: string;
  ownerUserId?: string | null;
}

export interface ICalendarUpdate {
  name?: string;
  color?: string;
  ownerUserId?: string | null;
}

/** A calendar mirrored from an iCalendar feed; the API never returns the feed address. */
export interface ICalendarSubscription {
  id: string;
  calendarId: string;
  createdBy: string | null;
  /** Who the calendar is for; set as the attendees of every imported event. */
  attendeeUserIds: string[];
  /** When the feed was last read successfully. */
  lastSyncedAt: string | null;
  /** Why the last attempt failed; `null` after a success. */
  lastError: string | null;
  createdAt: string;
}

export interface ICalendarSubscriptionInput {
  name: string;
  color: string;
  /** An `https://` or `webcal://` iCalendar feed address. */
  url: string;
  /** Who the calendar is for; the server defaults to the member subscribing. */
  attendeeUserIds?: string[];
}

export interface ICalendarEventFields {
  /** The series id; shared by every occurrence of a recurring event. */
  id: string;
  calendarId: string;
  title: string;
  location: string | null;
  /** IANA zone the event was planned in; all-day dates are read in it. */
  timezone: string;
  /** RFC 5545 RRULE value without DTSTART; the series starts at the event's start. */
  rrule: string | null;
  attendeeUserIds: string[];
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ITimedCalendarEvent extends ICalendarEventFields {
  allDay: false;
  /** UTC ISO instant. */
  startsAt: string;
  endsAt: string;
}

export interface IAllDayCalendarEvent extends ICalendarEventFields {
  allDay: true;
  /** `YYYY-MM-DD`. */
  startDate: string;
  /** `YYYY-MM-DD`, exclusive. */
  endDate: string;
}

export type CalendarEvent = ITimedCalendarEvent | IAllDayCalendarEvent;

export interface ICalendarEventOccurrenceFields {
  /** The occurrence's start before any override: a UTC instant for timed series, a date for all-day ones. */
  originalStart: string;
}

export type CalendarEventOccurrence = CalendarEvent &
  ICalendarEventOccurrenceFields;

export interface ICalendarEventInputFields {
  calendarId: string;
  title: string;
  location?: string | null;
  /** Required with `rrule`; the server defaults it to the household's on create otherwise. */
  timezone?: string;
  rrule?: string | null;
  attendeeUserIds?: string[];
}

export interface ITimedCalendarEventInput extends ICalendarEventInputFields {
  allDay: false;
  startsAt: string;
  endsAt: string;
}

export interface IAllDayCalendarEventInput extends ICalendarEventInputFields {
  allDay: true;
  startDate: string;
  endDate: string;
}

export type CalendarEventInput =
  ITimedCalendarEventInput | IAllDayCalendarEventInput;

export interface ITimedOccurrenceInput {
  title: string;
  location?: string | null;
  allDay: false;
  startsAt: string;
  endsAt: string;
}

export interface IAllDayOccurrenceInput {
  title: string;
  location?: string | null;
  allDay: true;
  startDate: string;
  endDate: string;
}

/** Replaces one occurrence's title, location and times; it keeps the series' all-day setting. */
export type OccurrenceInput = ITimedOccurrenceInput | IAllDayOccurrenceInput;

/** Events overlapping `[from, to)`, optionally limited to some calendars. */
export interface ICalendarEventRange {
  from: string;
  to: string;
  calendarIds?: string[];
}

export const calendarSchema = z.object({
  id: z.uuid(),
  householdId: z.uuid(),
  ownerUserId: z.uuid().nullable(),
  name: z.string(),
  color: z.string(),
  source: z.enum([CalendarSource.Local, CalendarSource.External]),
  readOnly: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<ICalendar>;

export const calendarSubscriptionSchema = z.object({
  id: z.uuid(),
  calendarId: z.uuid(),
  createdBy: z.uuid().nullable(),
  attendeeUserIds: z.array(z.uuid()),
  lastSyncedAt: z.iso.datetime().nullable(),
  lastError: z.string().nullable(),
  createdAt: z.iso.datetime(),
}) satisfies z.ZodType<ICalendarSubscription>;

const eventFields = {
  id: z.uuid(),
  calendarId: z.uuid(),
  title: z.string(),
  location: z.string().nullable(),
  timezone: z.string(),
  rrule: z.string().nullable(),
  attendeeUserIds: z.array(z.uuid()),
  createdBy: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
};

const timedEventSchema = z.object({
  ...eventFields,
  allDay: z.literal(false),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
});

const allDayEventSchema = z.object({
  ...eventFields,
  allDay: z.literal(true),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
});

export const calendarEventSchema = z.discriminatedUnion("allDay", [
  timedEventSchema,
  allDayEventSchema,
]) satisfies z.ZodType<CalendarEvent>;

export const calendarEventOccurrenceSchema = z.discriminatedUnion("allDay", [
  timedEventSchema.extend({ originalStart: z.iso.datetime() }),
  allDayEventSchema.extend({ originalStart: z.iso.date() }),
]) satisfies z.ZodType<CalendarEventOccurrence>;
