import type { PropsWithChildren } from "react";
import { ResolveResource } from "../../utils/resource";
import { ChoreOverviewContext } from "./ChoreContext";
import { useChoreOverviewStore } from "./useChoreOverviewStore";

/** Waits for the chores and provides them to `useChoreOverview`. Render under Suspense and an ErrorBoundary. */
export function ResolveChoreOverview({ children }: PropsWithChildren) {
  const { promise } = useChoreOverviewStore();
  return (
    <ResolveResource promise={promise} context={ChoreOverviewContext}>
      {children}
    </ResolveResource>
  );
}
