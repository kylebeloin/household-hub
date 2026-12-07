/** Input fields shared by timed and all-day events. */
export interface ICalendarEventInputFields {
  calendarId: string;
  title: string;
  location?: string | null;
  /** Defaults to the household's zone on create and is kept on replace. */
  timezone?: string;
  /** Requires `timezone`; the start must be the rule's first occurrence. */
  rrule?: string | null;
  attendeeUserIds?: string[];
}
