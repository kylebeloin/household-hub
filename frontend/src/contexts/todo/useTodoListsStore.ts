import { useRequiredContext } from "../../utils/resource";
import { TodoListsStoreContext } from "./TodoListsContext";

export function useTodoListsStore() {
  return useRequiredContext(
    TodoListsStoreContext,
    "useTodoListsStore",
    "TodoListsProvider",
  );
}
