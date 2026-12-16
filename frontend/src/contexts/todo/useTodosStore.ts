import { useRequiredContext } from "../../utils/resource";
import { TodosStoreContext } from "./TodosContext";

export function useTodosStore() {
  return useRequiredContext(
    TodosStoreContext,
    "useTodosStore",
    "TodosProvider",
  );
}
