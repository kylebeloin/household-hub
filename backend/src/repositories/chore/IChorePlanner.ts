import type {
  IChoreDefinition,
  IChoreOccurrence,
  IChorePlan,
} from "../../models/chore";

/**
 * Scheduling rules the repository applies inside its transaction. `today` is
 * the household's local date (YYYY-MM-DD); `null` means no open occurrence.
 */
export interface IChorePlanner {
  /** The first occurrence of a new chore. */
  first(chore: IChoreDefinition, today: string): IChorePlan | null;
  /** The occurrence after `previous` was done or skipped. */
  next(
    chore: IChoreDefinition,
    previous: IChoreOccurrence,
    today: string,
  ): IChorePlan | null;
  /** The open occurrence after an edit, given the one open before it. */
  replan(
    before: IChoreDefinition,
    after: IChoreDefinition,
    open: IChoreOccurrence | null,
    today: string,
  ): IChorePlan | null;
}
