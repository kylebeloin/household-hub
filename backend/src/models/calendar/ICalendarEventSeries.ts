import type { CalendarEvent } from "./CalendarEvent";
import type { ICalendarEventException } from "./ICalendarEventException";

/** An event as stored, with the exceptions to its occurrences. */
export interface ICalendarEventSeries {
  event: CalendarEvent;
  exceptions: ICalendarEventException[];
}
