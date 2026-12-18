import type { PropsWithChildren } from "react";
import { TodoListsStoreContext } from "./TodoListsContext";
import { useTodoListsController } from "./useTodoListsController";

export function TodoListsProvider({ children }: PropsWithChildren) {
  const store = useTodoListsController();
  return (
    <TodoListsStoreContext value={store}>{children}</TodoListsStoreContext>
  );
}
