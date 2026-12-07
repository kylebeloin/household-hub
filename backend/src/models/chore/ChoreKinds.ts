export const ChoreSchedule = {
  /** Repeats on an RRULE, whenever the last one was done. */
  Fixed: "fixed",
  /** Due a number of days after the last one was done or skipped. */
  AfterCompletion: "after_completion",
  Once: "once",
} as const;
export type ChoreSchedule = (typeof ChoreSchedule)[keyof typeof ChoreSchedule];

export const ChoreAssignment = {
  /** Always the same person, or anyone. */
  Fixed: "fixed",
  /** Takes turns through an ordered subset of members. */
  Rotate: "rotate",
} as const;
export type ChoreAssignment =
  (typeof ChoreAssignment)[keyof typeof ChoreAssignment];

export const ChoreOccurrenceStatus = {
  Open: "open",
  Done: "done",
  Skipped: "skipped",
} as const;
export type ChoreOccurrenceStatus =
  (typeof ChoreOccurrenceStatus)[keyof typeof ChoreOccurrenceStatus];
