import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { Temporal } from "../../utils/time";
import { spanOf, type IOccurrenceSpan } from "./calendarTime";

/** One occurrence on one of the days it covers. */
export interface IDayEntry {
  key: string;
  occurrence: CalendarEventOccurrence;
  calendar: ICalendar;
  span: IOccurrenceSpan;
  day: Temporal.PlainDate;
  /** It starts at a time on this day; otherwise it is all-day or continues from an earlier day. */
  startsAtTime: boolean;
}

/** Date strips and Month preview the same first few visible occurrences. */
export const datePreviewLimit = 3;

export function dateDots(entries: IDayEntry[] = []) {
  return entries.slice(0, datePreviewLimit).map(({ key, calendar }) => ({
    key,
    color: calendar.color,
  }));
}

interface IGroupOptions {
  timeZone: string;
  first: Temporal.PlainDate;
  last: Temporal.PlainDate;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
}

/**
 * Visible occurrences under each `YYYY-MM-DD` from `first` to `last` that they
 * cover in the viewer's zone. Each day lists all-day and continuing entries
 * first, then the rest by start time.
 */
export function groupByDay(
  occurrences: CalendarEventOccurrence[],
  { timeZone, first, last, calendars, hiddenCalendarIds }: IGroupOptions,
): Map<string, IDayEntry[]> {
  const byId = new Map(calendars.map((calendar) => [calendar.id, calendar]));
  const hidden = new Set(hiddenCalendarIds);
  const days = new Map<string, IDayEntry[]>();

  for (const occurrence of occurrences) {
    const calendar = byId.get(occurrence.calendarId);
    if (!calendar || hidden.has(calendar.id)) continue;
    const span = spanOf(occurrence, timeZone);
    let day =
      Temporal.PlainDate.compare(span.first, first) < 0 ? first : span.first;
    while (
      Temporal.PlainDate.compare(day, span.last) <= 0 &&
      Temporal.PlainDate.compare(day, last) <= 0
    ) {
      const date = day.toString();
      const entries = days.get(date) ?? [];
      entries.push({
        key: `${occurrence.id}/${occurrence.originalStart}/${date}`,
        occurrence,
        calendar,
        span,
        day,
        startsAtTime: !!span.start && day.equals(span.first),
      });
      days.set(date, entries);
      day = day.add({ days: 1 });
    }
  }

  const sortKey = (entry: IDayEntry) =>
    entry.startsAtTime && entry.span.start
      ? entry.span.start.epochMilliseconds
      : Number.MIN_SAFE_INTEGER;
  for (const entries of days.values())
    entries.sort((a, b) => sortKey(a) - sortKey(b));
  return days;
}
