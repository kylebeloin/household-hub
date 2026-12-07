import type { CalendarSource } from "../../models/calendar";

export interface ICalendarRow {
  id: string;
  household_id: string;
  owner_user_id: string | null;
  name: string;
  color: string;
  source: CalendarSource;
  read_only: boolean;
  created_at: Date;
  updated_at: Date;
}
