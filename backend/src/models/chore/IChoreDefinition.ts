import type { ChoreAssignment, ChoreSchedule } from "./ChoreKinds";

/** How a chore repeats and who does it; what scheduling needs to know. */
export interface IChoreDefinition {
  schedule: ChoreSchedule;
  /** Set for a fixed schedule only; date-only UNTIL. */
  rrule: string | null;
  /** Set for an after-completion schedule only. */
  intervalDays: number | null;
  /** The first day it can be due, in the household's zone. */
  startsOn: string;
  assignment: ChoreAssignment;
  /** Fixed assignment only; `null` means anyone. */
  assigneeUserId: string | null;
  /** Rotation only, in turn order. */
  rotationUserIds: string[];
}
