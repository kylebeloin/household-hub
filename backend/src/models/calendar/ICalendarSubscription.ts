/** A calendar mirrored from an iCalendar feed; the feed address is never returned. */
export interface ICalendarSubscription {
  id: string;
  calendarId: string;
  createdBy: string | null;
  /** Who the calendar is for; set as the attendees of every imported event. */
  attendeeUserIds: string[];
  /** When the feed was last read successfully. */
  lastSyncedAt: string | null;
  /** Why the last attempt failed; `null` after a success. */
  lastError: string | null;
  createdAt: string;
}
