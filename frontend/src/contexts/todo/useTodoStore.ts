import { use } from "react";
import { TodoContext } from "./TodoContext";
import type { TodoStore } from "./useTodoController";

/** The to-do resource and its commands, without resolving it. */
export function useTodoStore(): TodoStore {
  const store = use(TodoContext);
  if (!store) throw new Error("useTodoStore called outside TodoProvider");
  return store;
}
