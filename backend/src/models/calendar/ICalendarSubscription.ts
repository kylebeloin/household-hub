/** A calendar mirrored from an iCalendar feed; the feed address is never returned. */
export interface ICalendarSubscription {
  id: string;
  calendarId: string;
  createdBy: string | null;
  /** When the feed was last read successfully. */
  lastSyncedAt: string | null;
  /** Why the last attempt failed; `null` after a success. */
  lastError: string | null;
  createdAt: string;
}
