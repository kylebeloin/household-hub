import type { PropsWithChildren } from "react";
import { GroceryOverviewStoreContext } from "./GroceryOverviewContext";
import { useGroceryOverviewController } from "./useGroceryOverviewController";

interface IGroceryOverviewProviderProps extends PropsWithChildren {
  /** Past-trip search; change it in a transition to keep the old results on screen. */
  query: string;
}

/** Mount under `HouseholdScope`. */
export function GroceryOverviewProvider({
  query,
  children,
}: IGroceryOverviewProviderProps) {
  const store = useGroceryOverviewController(query);
  return (
    <GroceryOverviewStoreContext value={store}>
      {children}
    </GroceryOverviewStoreContext>
  );
}
