import { useRequiredContext } from "../../utils/resource";
import { TodoListsContext } from "./TodoListsContext";

export function useTodoLists() {
  return useRequiredContext(
    TodoListsContext,
    "useTodoLists",
    "ResolveTodoLists",
  ).value;
}
