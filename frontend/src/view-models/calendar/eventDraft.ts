import type {
  CalendarEvent,
  CalendarEventInput,
  CalendarEventOccurrence,
  OccurrenceInput,
} from "../../models";
import { Temporal } from "../../utils/time";
import { tryCatch } from "../../utils/tryCatch";
import type { Result } from "../../utils/types";
import { parseDate } from "./calendarTime";
import {
  buildRecurrence,
  emptyRecurrence,
  recurrenceDraftOf,
  type IRecurrenceDraft,
} from "./recurrence";

/** The event form's fields, as wall-clock values in the event's zone. All-day end dates are inclusive here. */
export interface IEventDraft extends IRecurrenceDraft {
  title: string;
  calendarId: string;
  location: string;
  allDay: boolean;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  attendeeUserIds: string[];
}

type Times =
  | { allDay: false; startsAt: string; endsAt: string }
  | { allDay: true; startDate: string; endDate: string };

function hhmm(time: Temporal.ZonedDateTime): string {
  return time.toPlainTime().toString({ smallestUnit: "minute" });
}

/** A blank one-hour event on `date`, starting at `time` (`HH:MM`, 09:00 by default). */
export function newEventDraft(
  date: string,
  calendarId: string,
  time = "09:00",
): IEventDraft {
  const start = Temporal.PlainDate.from(date).toPlainDateTime(time);
  const end = start.add({ hours: 1 });
  return {
    ...emptyRecurrence(start.toPlainDate()),
    title: "",
    calendarId,
    location: "",
    allDay: false,
    startDate: date,
    startTime: time,
    endDate: end.toPlainDate().toString(),
    endTime: end.toPlainTime().toString({ smallestUnit: "minute" }),
    attendeeUserIds: [],
  };
}

/** The form fields for an occurrence, read in its own zone. */
export function occurrenceDraft(
  occurrence: CalendarEventOccurrence,
): IEventDraft {
  const zone = occurrence.timezone;
  const fields = {
    title: occurrence.title,
    calendarId: occurrence.calendarId,
    location: occurrence.location ?? "",
    attendeeUserIds: occurrence.attendeeUserIds,
  };
  if (occurrence.allDay) {
    const start = Temporal.PlainDate.from(occurrence.startDate);
    return {
      ...recurrenceDraftOf(occurrence.rrule, start, true, zone),
      ...fields,
      allDay: true,
      startDate: occurrence.startDate,
      startTime: "09:00",
      endDate: Temporal.PlainDate.from(occurrence.endDate)
        .subtract({ days: 1 })
        .toString(),
      endTime: "10:00",
    };
  }
  const start = Temporal.Instant.from(occurrence.startsAt).toZonedDateTimeISO(
    zone,
  );
  const end = Temporal.Instant.from(occurrence.endsAt).toZonedDateTimeISO(zone);
  return {
    ...recurrenceDraftOf(occurrence.rrule, start.toPlainDate(), false, zone),
    ...fields,
    allDay: false,
    startDate: start.toPlainDate().toString(),
    startTime: hhmm(start),
    endDate: end.toPlainDate().toString(),
    endTime: hhmm(end),
  };
}

function zoned(
  date: string,
  time: string,
  zone: string,
): Temporal.ZonedDateTime | null {
  const [value] = tryCatch(() =>
    Temporal.PlainDateTime.from(`${date}T${time}`).toZonedDateTime(zone),
  );
  return value;
}

export type EventIntervalField =
  "startDate" | "startTime" | "endDate" | "endTime";

/** Applies a date or time edit, moving the opposite endpoint only if the range would be reversed or empty. */
export function changeDraftInterval(
  draft: IEventDraft,
  field: EventIntervalField,
  value: string,
  zone: string,
): Partial<IEventDraft> {
  const change = { [field]: value };
  const { startDate, startTime, endDate, endTime } = { ...draft, ...change };
  const changedStart = field === "startDate" || field === "startTime";
  const otherDate = changedStart ? "endDate" : "startDate";

  if (draft.allDay) {
    const start = parseDate(startDate);
    const end = parseDate(endDate);
    return start && end && Temporal.PlainDate.compare(start, end) > 0
      ? { ...change, [otherDate]: changedStart ? startDate : endDate }
      : change;
  }

  const start = zoned(startDate, startTime, zone);
  const end = zoned(endDate, endTime, zone);
  if (!start || !end || Temporal.ZonedDateTime.compare(start, end) < 0)
    return change;

  const anchor = changedStart ? start : end;
  const shifted = anchor.add({ hours: changedStart ? 1 : -1 });
  const displayed = shifted.toPlainDateTime().toZonedDateTime(zone);
  // The form reads repeated times as the earlier occurrence; move past the overlap if that would undo the repair.
  const other =
    changedStart && Temporal.ZonedDateTime.compare(displayed, anchor) <= 0
      ? shifted.add({
          nanoseconds: displayed.offsetNanoseconds - shifted.offsetNanoseconds,
        })
      : shifted;
  return {
    ...change,
    [otherDate]: other.toPlainDate().toString(),
    [changedStart ? "endTime" : "startTime"]: hhmm(other),
  };
}

/** The draft's times as API values, or why they are not valid. */
export function draftTimes(
  draft: IEventDraft,
  zone: string,
): Result<Times, string> {
  if (draft.allDay) {
    const start = parseDate(draft.startDate);
    const end = parseDate(draft.endDate);
    if (!start || !end) return [null, "Enter a start and end date."];
    if (Temporal.PlainDate.compare(end, start) < 0)
      return [null, "The end date must be on or after the start date."];
    return [
      {
        allDay: true,
        startDate: start.toString(),
        endDate: end.add({ days: 1 }).toString(),
      },
      null,
    ];
  }
  const start = zoned(draft.startDate, draft.startTime, zone);
  const end = zoned(draft.endDate, draft.endTime, zone);
  if (!start || !end) return [null, "Enter a start and end date and time."];
  if (Temporal.ZonedDateTime.compare(end, start) <= 0)
    return [null, "The end must be after the start."];
  return [
    {
      allDay: false,
      startsAt: start.toInstant().toString(),
      endsAt: end.toInstant().toString(),
    },
    null,
  ];
}

/** The full event input for a draft, with its rule built against the draft's start. */
export function draftInput(
  draft: IEventDraft,
  zone: string,
): Result<CalendarEventInput, string> {
  const title = draft.title.trim();
  if (!title) return [null, "Enter a title."];
  const [times, invalid] = draftTimes(draft, zone);
  if (invalid !== null) return [null, invalid];
  const start = parseDate(draft.startDate);
  if (!start) return [null, "Enter a start date."];
  const [rrule, badRule] = buildRecurrence(draft, start, draft.allDay, zone);
  if (badRule !== null) return [null, badRule];
  return [
    {
      ...times,
      calendarId: draft.calendarId,
      title,
      location: draft.location.trim() || null,
      timezone: zone,
      rrule,
      attendeeUserIds: draft.attendeeUserIds,
    },
    null,
  ];
}

export function draftOccurrenceInput(
  draft: IEventDraft,
  zone: string,
): Result<OccurrenceInput, string> {
  const title = draft.title.trim();
  if (!title) return [null, "Enter a title."];
  const [times, invalid] = draftTimes(draft, zone);
  if (invalid !== null) return [null, invalid];
  return [{ ...times, title, location: draft.location.trim() || null }, null];
}

function dateIn(value: string, allDay: boolean, zone: string) {
  return allDay
    ? Temporal.PlainDate.from(value)
    : Temporal.Instant.from(value).toZonedDateTimeISO(zone).toPlainDate();
}

/**
 * Moves an edit of one occurrence onto the whole series: the series' start
 * shifts by as many days as the occurrence moved, at the draft's time and length.
 */
export function shiftToSeries(
  draft: IEventDraft,
  occurrence: CalendarEventOccurrence,
  series: CalendarEvent,
): IEventDraft {
  const zone = series.timezone;
  const original = dateIn(occurrence.originalStart, occurrence.allDay, zone);
  const seriesStart = dateIn(
    series.allDay ? series.startDate : series.startsAt,
    series.allDay,
    zone,
  );
  const start = parseDate(draft.startDate);
  const end = parseDate(draft.endDate);
  if (!start || !end) return draft;
  const moved = original.until(start).days;
  const length = start.until(end).days;
  const newStart = seriesStart.add({ days: moved });
  return {
    ...draft,
    startDate: newStart.toString(),
    endDate: newStart.add({ days: length }).toString(),
  };
}
