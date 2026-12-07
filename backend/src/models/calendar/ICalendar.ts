import type { CalendarSource } from "./CalendarSource";

export interface ICalendar {
  id: string;
  householdId: string;
  /** A personal calendar's owner; `null` for a shared one. */
  ownerUserId: string | null;
  name: string;
  color: string;
  source: CalendarSource;
  readOnly: boolean;
  createdAt: string;
  updatedAt: string;
}
