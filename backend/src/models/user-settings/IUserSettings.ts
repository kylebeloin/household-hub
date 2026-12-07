export interface IUserSettings {
  color: string | null;
  avatarUrl: null;
  timezone: string | null;
  /** Calendars in the user's household they have hidden, sorted. */
  hiddenCalendarIds: string[];
}
