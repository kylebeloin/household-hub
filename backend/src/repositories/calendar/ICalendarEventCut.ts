/** How to end a series before one of its occurrences. */
export interface ICalendarEventCut {
  /** Exceptions from this occurrence on are discarded. */
  fromOriginalStart: string;
  rrule: string;
  recurrenceUntil: string;
}
