export interface ICalendarSubscriptionInput {
  name: string;
  color: string;
  /** An `https://` or `webcal://` iCalendar feed address. */
  url: string;
  /** Who the calendar is for; defaults to the member subscribing. */
  attendeeUserIds?: string[];
}
