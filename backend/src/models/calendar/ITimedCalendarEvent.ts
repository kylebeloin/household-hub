import type { ICalendarEventFields } from "./ICalendarEventFields";

export interface ITimedCalendarEvent extends ICalendarEventFields {
  allDay: false;
  /** UTC ISO instant. */
  startsAt: string;
  /** UTC ISO instant, after `startsAt`. */
  endsAt: string;
}
