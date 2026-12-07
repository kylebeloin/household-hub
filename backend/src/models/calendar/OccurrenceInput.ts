import type { IAllDayOccurrenceInput } from "./IAllDayOccurrenceInput";
import type { ITimedOccurrenceInput } from "./ITimedOccurrenceInput";

/** Replaces one occurrence's title, location and times; it keeps the series' all-day setting. */
export type OccurrenceInput = ITimedOccurrenceInput | IAllDayOccurrenceInput;
