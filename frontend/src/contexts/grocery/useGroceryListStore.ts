import { useRequiredContext } from "../../utils/resource";
import { GroceryListStoreContext } from "./GroceryListContext";
import type { GroceryListStore } from "./useGroceryListController";

/** The grocery list resource and its commands, without resolving it. */
export function useGroceryListStore(): GroceryListStore {
  return useRequiredContext(
    GroceryListStoreContext,
    "useGroceryListStore",
    "GroceryListProvider",
  );
}
