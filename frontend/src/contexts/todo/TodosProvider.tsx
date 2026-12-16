import type { PropsWithChildren } from "react";
import { TodosStoreContext } from "./TodosContext";
import { useTodosController } from "./useTodosController";

export function TodosProvider({ children }: PropsWithChildren) {
  const store = useTodosController();
  return <TodosStoreContext value={store}>{children}</TodosStoreContext>;
}
