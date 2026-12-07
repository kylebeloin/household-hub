import { StaleContextError } from "../../services/errors";
import { useSubmission } from "../useSubmission";

/** One command at a time; `act` resolves to an error message, or `null` when it succeeded or did not run. */
export function useGroceryCommand(failure: string) {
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
    return failure;
  }

  return { act, isPending };
}
