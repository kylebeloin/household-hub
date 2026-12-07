import { useRequiredContext } from "../../utils/resource";
import { TodoStoreContext } from "./TodoContext";
import type { TodoStore } from "./useTodoController";

/** The to-do resource and its commands, without resolving it. */
export function useTodoStore(): TodoStore {
  return useRequiredContext(TodoStoreContext, "useTodoStore", "TodoProvider");
}
