import type { PropsWithChildren } from "react";
import { ResolveResource } from "../../utils/resource";
import { TodosContext } from "./TodosContext";
import { useTodosStore } from "./useTodosStore";

export function ResolveTodos({ children }: PropsWithChildren) {
  const { promise } = useTodosStore();
  return (
    <ResolveResource promise={promise} context={TodosContext}>
      {children}
    </ResolveResource>
  );
}
