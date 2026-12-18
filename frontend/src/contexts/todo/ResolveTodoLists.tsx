import type { PropsWithChildren } from "react";
import { ResolveResource } from "../../utils/resource";
import { TodoListsContext } from "./TodoListsContext";
import { useTodoListsStore } from "./useTodoListsStore";

export function ResolveTodoLists({ children }: PropsWithChildren) {
  const { promise } = useTodoListsStore();
  return (
    <ResolveResource promise={promise} context={TodoListsContext}>
      {children}
    </ResolveResource>
  );
}
