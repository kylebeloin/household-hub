import type {
  CalendarEventOccurrence,
  ICalendarEventRange,
} from "../../models";
import { Temporal } from "../../utils/time";
import { getBrowserTimeZone } from "../../utils/timezone";
import { tryCatch } from "../../utils/tryCatch";

const dateParam = /^\d{4}-\d{2}-\d{2}$/;

/** The zone the viewer reads times in: their own, else the household's, else the browser's. */
export function viewerTimeZone(
  userZone: string | null | undefined,
  householdZone: string | undefined,
): string {
  return userZone || householdZone || getBrowserTimeZone();
}

export function parseDate(value: string | null): Temporal.PlainDate | null {
  if (!value || !dateParam.test(value)) return null;
  const [date] = tryCatch(() =>
    Temporal.PlainDate.from(value, { overflow: "reject" }),
  );
  return date;
}

/** The query range for `days` days from `start`, padded a day each side for all-day events read in other zones. */
export function queryRange(
  start: Temporal.PlainDate,
  days: number,
  timeZone: string,
): ICalendarEventRange {
  const instant = (date: Temporal.PlainDate) =>
    date.toZonedDateTime(timeZone).toInstant().toString();
  return {
    from: instant(start.subtract({ days: 1 })),
    to: instant(start.add({ days: days + 1 })),
  };
}

/** The days an occurrence covers in the viewer's zone, and its bounds when timed. */
export interface IOccurrenceSpan {
  first: Temporal.PlainDate;
  last: Temporal.PlainDate;
  start: Temporal.ZonedDateTime | null;
  end: Temporal.ZonedDateTime | null;
}

export function spanOf(
  occurrence: CalendarEventOccurrence,
  timeZone: string,
): IOccurrenceSpan {
  if (occurrence.allDay) {
    return {
      first: Temporal.PlainDate.from(occurrence.startDate),
      last: Temporal.PlainDate.from(occurrence.endDate).subtract({ days: 1 }),
      start: null,
      end: null,
    };
  }
  const start = Temporal.Instant.from(occurrence.startsAt).toZonedDateTimeISO(
    timeZone,
  );
  const end = Temporal.Instant.from(occurrence.endsAt).toZonedDateTimeISO(
    timeZone,
  );
  // An event ending exactly at midnight does not reach into the next day.
  const last = end.subtract({ nanoseconds: 1 }).toPlainDate();
  const first = start.toPlainDate();
  return {
    first,
    last: Temporal.PlainDate.compare(last, first) < 0 ? first : last,
    start,
    end,
  };
}

export function formatTime(time: Temporal.ZonedDateTime): string {
  return time.toLocaleString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function formatWeekdayInitial(date: Temporal.PlainDate): string {
  return date.toLocaleString(undefined, { weekday: "narrow" });
}

/** "Tuesday" when one day fills the grid, "Tue" when several share it. */
export function formatWeekday(
  date: Temporal.PlainDate,
  width: "long" | "short",
): string {
  return date.toLocaleString(undefined, { weekday: width });
}

export function formatDay(date: Temporal.PlainDate): string {
  return date.toLocaleString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

/** Whether a date needs its year to be unambiguous: it is not in this year. */
export function needsYear(...dates: Temporal.PlainDate[]): boolean {
  const year = Temporal.Now.plainDateISO().year;
  return dates.some((date) => date.year !== year);
}

export function formatShortDate(date: Temporal.PlainDate): string {
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: needsYear(date) ? "numeric" : undefined,
  });
}

/** A date range without repeated parts, such as "Dec 7 – 20". */
export function formatDateRange(
  start: Temporal.PlainDate,
  last: Temporal.PlainDate,
): string {
  const toDate = (date: Temporal.PlainDate) =>
    new Date(date.year, date.month - 1, date.day);
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: needsYear(start, last) ? "numeric" : undefined,
  }).formatRange(toDate(start), toDate(last));
}

/** How an occurrence reads on `day`, one of the days it covers. */
export function timeLabel(span: IOccurrenceSpan, day: Temporal.PlainDate) {
  const { start, end } = span;
  if (!start || !end) return "All day";
  const isFirst = day.equals(span.first);
  const isLast = day.equals(span.last);
  if (isFirst && isLast) return `${formatTime(start)} – ${formatTime(end)}`;
  if (isFirst) return `From ${formatTime(start)}`;
  if (isLast) return `Until ${formatTime(end)}`;
  return "All day";
}
