/** Events overlapping `[from, to)`, optionally limited to some calendars. */
export interface ICalendarEventRange {
  from: string;
  to: string;
  calendarIds?: string[];
}
