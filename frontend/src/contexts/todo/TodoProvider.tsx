import type { PropsWithChildren } from "react";
import { TodoStoreContext } from "./TodoContext";
import { useTodoController } from "./useTodoController";

/** Mount under `HouseholdScope`. */
export function TodoProvider({ children }: PropsWithChildren) {
  const store = useTodoController();
  return <TodoStoreContext value={store}>{children}</TodoStoreContext>;
}
