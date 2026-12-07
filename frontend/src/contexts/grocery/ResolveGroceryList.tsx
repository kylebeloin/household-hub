import type { PropsWithChildren } from "react";
import { ResolveResource } from "../../utils/resource";
import { GroceryListContext } from "./GroceryListContext";
import { useGroceryListStore } from "./useGroceryListStore";

/** Waits for the list and provides it to `useGroceryList`. Render under Suspense and an ErrorBoundary. */
export function ResolveGroceryList({ children }: PropsWithChildren) {
  const { promise } = useGroceryListStore();
  return (
    <ResolveResource promise={promise} context={GroceryListContext}>
      {children}
    </ResolveResource>
  );
}
