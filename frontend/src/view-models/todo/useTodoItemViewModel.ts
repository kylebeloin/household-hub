import { useResourceStore } from "../../contexts/household";
import { todos } from "../../contexts/todo";
import type { ITodoItem, ITodoUpdate } from "../../models";
import { StaleContextError } from "../../services/errors";
import { useSubmission } from "../useSubmission";

/** Commands for one to-do row. Each resolves to an error message, or `null` when it succeeded or did not run. */
export function useTodoItemViewModel(item: ITodoItem) {
  const store = useResourceStore(todos);
  const { state, isPending, submit, reset } = useSubmission<void>();
  const isDone = item.completedAt !== null;

  async function act(work: () => Promise<void>): Promise<string | null> {
    const result = await submit(work);
    const error = result?.[1];
    if (!error) return null;
    // The store reloads the household; the row stays usable for the refreshed data.
    if (error instanceof StaleContextError) {
      reset();
      return "Your household changed, so this change was not saved.";
    }
    return "We couldn't change this to-do. Please try again.";
  }

  return {
    isDone,
    disabled: isPending || store.isRefreshing,
    error:
      state.status === "failed"
        ? "Unable to change this to-do. Please try again."
        : "",
    toggle: () => act(() => store.update(item.id, { completed: !isDone })),
    /** Marks it not done, whatever this render last saw; for undo after the row is gone. */
    reopen: () => act(() => store.update(item.id, { completed: false })),
    assign: (assigneeUserId: string | null) =>
      act(() => store.update(item.id, { assigneeUserId })),
    remove: () => act(() => store.remove(item.id)),
    rename: (title: string) => act(() => store.update(item.id, { title })),
    edit: (input: ITodoUpdate) => act(() => store.update(item.id, input)),
  };
}
