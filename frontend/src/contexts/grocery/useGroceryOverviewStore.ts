import { useRequiredContext } from "../../utils/resource";
import { GroceryOverviewStoreContext } from "./GroceryOverviewContext";
import type { GroceryOverviewStore } from "./useGroceryOverviewController";

/** The groceries overview and its commands, without resolving it. */
export function useGroceryOverviewStore(): GroceryOverviewStore {
  return useRequiredContext(
    GroceryOverviewStoreContext,
    "useGroceryOverviewStore",
    "GroceryOverviewProvider",
  );
}
