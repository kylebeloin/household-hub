import type { PropsWithChildren } from "react";
import { ResolveResource } from "../../utils/resource";
import { GroceryOverviewContext } from "./GroceryOverviewContext";
import { useGroceryOverviewStore } from "./useGroceryOverviewStore";

/** Waits for the overview and provides it to `useGroceryOverview`. Render under Suspense and an ErrorBoundary. */
export function ResolveGroceryOverview({ children }: PropsWithChildren) {
  const { promise } = useGroceryOverviewStore();
  return (
    <ResolveResource promise={promise} context={GroceryOverviewContext}>
      {children}
    </ResolveResource>
  );
}
