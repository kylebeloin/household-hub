import { StaleContextError } from "../../services/errors";
import { tryCatch } from "../../utils/tryCatch";
import { useSubmission } from "../useSubmission";
import type { ICheckItem } from "./ICheckItem";

/** Check and undo for one row; each resolves to an error message or `null`. */
export function useCheckItemViewModel(item: ICheckItem) {
  const { state, isPending, submit, reset } = useSubmission<void>();
  // Stays ticked from the tap until the refreshed list drops the row.
  const isChecked = isPending || state.status === "succeeded";

  async function check(): Promise<string | null> {
    const result = await submit(item.check);
    const error = result?.[1];
    if (!error) return null;
    // The store reloads the household; the row stays usable for the refreshed data.
    if (error instanceof StaleContextError) {
      reset();
      return "Your household changed, so this change was not saved.";
    }
    return "We couldn't save that. Please try again.";
  }

  return {
    isChecked,
    disabled: isChecked,
    check,
    /** Not tied to this row's state: the row is gone once checked. */
    undo: async (): Promise<string | null> => {
      const [, error] = await tryCatch(item.uncheck);
      return error ? "We couldn't undo that. Please try again." : null;
    },
  };
}
