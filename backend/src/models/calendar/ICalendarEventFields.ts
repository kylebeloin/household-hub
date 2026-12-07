/** Fields shared by timed and all-day events. */
export interface ICalendarEventFields {
  id: string;
  calendarId: string;
  title: string;
  location: string | null;
  /** IANA zone the event was planned in; all-day dates are read in it. */
  timezone: string;
  /** RFC 5545 RRULE value without DTSTART; the series starts at the event's start. */
  rrule: string | null;
  attendeeUserIds: string[];
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}
