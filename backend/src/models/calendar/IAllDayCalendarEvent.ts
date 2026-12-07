import type { ICalendarEventFields } from "./ICalendarEventFields";

export interface IAllDayCalendarEvent extends ICalendarEventFields {
  allDay: true;
  /** `YYYY-MM-DD`. */
  startDate: string;
  /** `YYYY-MM-DD`, exclusive. */
  endDate: string;
}
