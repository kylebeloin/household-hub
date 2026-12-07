export interface ICalendarEventRow {
  id: string;
  calendar_id: string;
  title: string;
  location: string | null;
  all_day: boolean;
  starts_at: Date | null;
  ends_at: Date | null;
  /** `YYYY-MM-DD`, formatted in SQL so the driver does not shift it into the server's zone. */
  start_date: string | null;
  end_date: string | null;
  timezone: string;
  rrule: string | null;
  attendee_user_ids: string[];
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
}
