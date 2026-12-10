export interface ICalendarSubscriptionInput {
  name: string;
  color: string;
  /** An `https://` or `webcal://` iCalendar feed address. */
  url: string;
}
