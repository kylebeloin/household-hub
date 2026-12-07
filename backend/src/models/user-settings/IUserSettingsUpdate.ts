export interface IUserSettingsUpdate {
  color?: string | null;
  timezone?: string | null;
  /** Replaces the whole hidden set. */
  hiddenCalendarIds?: string[];
}
