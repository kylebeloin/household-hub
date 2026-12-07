import type { IGroceryListDetail } from "../../models";
import { useRequiredContext } from "../../utils/resource";
import { GroceryListContext } from "./GroceryListContext";

/** The list with its items. Use below `ResolveGroceryList`. */
export function useGroceryList(): IGroceryListDetail {
  return useRequiredContext(
    GroceryListContext,
    "useGroceryList",
    "ResolveGroceryList",
  ).value;
}
