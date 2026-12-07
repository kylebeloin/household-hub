import type { PropsWithChildren } from "react";
import { ChoreOverviewStoreContext } from "./ChoreContext";
import { useChoreOverviewController } from "./useChoreOverviewController";

/** Mount under `HouseholdScope`. */
export function ChoreOverviewProvider({ children }: PropsWithChildren) {
  const store = useChoreOverviewController();
  return (
    <ChoreOverviewStoreContext value={store}>
      {children}
    </ChoreOverviewStoreContext>
  );
}
