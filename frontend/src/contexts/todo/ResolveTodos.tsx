import type { PropsWithChildren } from "react";
import { ResolveResource } from "../../utils/resource";
import { TodosContext } from "./TodoContext";
import { useTodoStore } from "./useTodoStore";

/** Waits for the to-dos and provides them to `useTodos`. Render under Suspense and an ErrorBoundary. */
export function ResolveTodos({ children }: PropsWithChildren) {
  const { promise } = useTodoStore();
  return (
    <ResolveResource promise={promise} context={TodosContext}>
      {children}
    </ResolveResource>
  );
}
