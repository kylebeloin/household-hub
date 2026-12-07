import type { PropsWithChildren } from "react";
import { ResolveResource } from "../../utils/resource";
import { OpenGroceryListsContext } from "./OpenGroceryListsContext";
import { useOpenGroceryListsStore } from "./useOpenGroceryListsStore";

/** Waits for the open lists and provides them to `useOpenGroceryLists`. Render under Suspense and an ErrorBoundary. */
export function ResolveOpenGroceryLists({ children }: PropsWithChildren) {
  const { promise } = useOpenGroceryListsStore();
  return (
    <ResolveResource promise={promise} context={OpenGroceryListsContext}>
      {children}
    </ResolveResource>
  );
}
