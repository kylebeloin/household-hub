import type { IGroceryOverview } from "../../services/grocery";
import { useRequiredContext } from "../../utils/resource";
import { GroceryOverviewContext } from "./GroceryOverviewContext";

/** Open lists, matching past trips and tags. Use below `ResolveGroceryOverview`. */
export function useGroceryOverview(): IGroceryOverview {
  return useRequiredContext(
    GroceryOverviewContext,
    "useGroceryOverview",
    "ResolveGroceryOverview",
  ).value;
}
