import type { OccurrenceInput } from "./OccurrenceInput";

/** A change to one occurrence of a series: cancelled, or overridden. */
export interface ICalendarEventException {
  originalStart: string;
  cancelled: boolean;
  /** `null` exactly when `cancelled`. */
  override: OccurrenceInput | null;
}
