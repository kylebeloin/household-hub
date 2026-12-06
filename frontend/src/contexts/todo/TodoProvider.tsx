import type { PropsWithChildren } from "react";
import { TodoContext } from "./TodoContext";
import { useTodoController } from "./useTodoController";

/** Mount under a loaded household, keyed by household id. */
export function TodoProvider({ children }: PropsWithChildren) {
  const store = useTodoController();
  return <TodoContext value={store}>{children}</TodoContext>;
}
