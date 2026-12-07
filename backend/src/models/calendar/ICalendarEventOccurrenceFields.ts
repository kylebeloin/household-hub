/** Identifies one occurrence of a series by its unmodified start. */
export interface ICalendarEventOccurrenceFields {
  /** The occurrence's start before any override: a UTC ISO instant for timed series, `YYYY-MM-DD` for all-day ones. */
  originalStart: string;
}
