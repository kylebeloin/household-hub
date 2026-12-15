import { useResourceStore, useResourceValue } from "../../contexts/household";
import { todoLists, todos } from "../../contexts/todo";
import type { ITodoListInput } from "../../models";
import { StaleContextError } from "../../services/errors";
import { useSubmission } from "../useSubmission";

export function useTodoListManagerViewModel() {
  const lists = useResourceValue(todoLists);
  const store = useResourceStore(todoLists);
  const items = useResourceStore(todos);
  const { isPending, submit, reset } = useSubmission<void>();

  async function remove(id: string): Promise<string | null> {
    const result = await submit(() => store.remove(id, items.refresh));
    if (!result) return "Another action is in progress. Please try again.";
    const [, error] = result;
    if (!error) return null;
    if (error instanceof StaleContextError) {
      reset();
      return "Your household changed, so this list was not deleted.";
    }
    return "We couldn't delete this list. Please try again.";
  }

  return {
    lists,
    busy: isPending || store.isRefreshing,
    create: (input: ITodoListInput) => store.create(input),
    rename: (id: string, input: ITodoListInput) => store.rename(id, input),
    remove,
  };
}
