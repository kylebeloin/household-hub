import type { CalendarEventInput } from "../../models/calendar";

/** A new series and when its last occurrence ends (`null` if never). */
export interface INewCalendarEventSeries {
  id: string;
  data: CalendarEventInput;
  recurrenceUntil: string | null;
}
