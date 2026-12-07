import { ChoreService } from "../../services/chore";

type Write = (work: () => Promise<unknown>) => Promise<void>;

/** Complete, skip and undo for occurrences, as writes of the resource that shows them. */
export function occurrenceCommands(householdId: string, write: Write) {
  return {
    complete: (occurrenceId: string) =>
      write(() => ChoreService.complete(householdId, occurrenceId)),
    skip: (occurrenceId: string) =>
      write(() => ChoreService.skip(householdId, occurrenceId)),
    /** Undoes the chore's latest done or skipped occurrence. */
    reopen: (occurrenceId: string) =>
      write(() => ChoreService.reopen(householdId, occurrenceId)),
  };
}
