import { StaleContextError } from "../../services/errors";
import { tryCatch } from "../../utils/tryCatch";
import { useSubmission } from "../useSubmission";
import type { IOccurrenceCommands } from "./IOccurrenceCommands";

/** Done, skip and undo for one due chore; each resolves to an error message or `null`. */
export function useDueChoreItemViewModel(
  occurrenceId: string,
  commands: IOccurrenceCommands,
) {
  const { isPending, submit, reset } = useSubmission<void>();

  async function act(work: () => Promise<void>): Promise<string | null> {
    const result = await submit(work);
    const error = result?.[1];
    if (!error) return null;
    // The store reloads the household; later commands must still run.
    if (error instanceof StaleContextError) {
      reset();
      return "Your household changed, so this change was not saved.";
    }
    return "We couldn't update this chore. Please try again.";
  }

  return {
    disabled: isPending || commands.isRefreshing,
    complete: () => act(() => commands.complete(occurrenceId)),
    skip: () => act(() => commands.skip(occurrenceId)),
    /** Not tied to this row's pending state: the row is gone once resolved. */
    undo: async (): Promise<string | null> => {
      const [, error] = await tryCatch(() => commands.reopen(occurrenceId));
      return error ? "We couldn't undo that. Please try again." : null;
    },
  };
}
