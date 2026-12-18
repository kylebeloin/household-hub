import type { ICalendarEventRange } from "../../models";

/** Calendar filters are order-independent; an empty filter means all calendars. */
export function calendarEventRangeKey(range: ICalendarEventRange): string {
  return JSON.stringify([
    range.from,
    range.to,
    [...(range.calendarIds ?? [])].sort(),
  ]);
}
