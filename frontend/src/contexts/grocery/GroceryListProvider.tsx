import type { PropsWithChildren } from "react";
import { GroceryListStoreContext } from "./GroceryListContext";
import { useGroceryListController } from "./useGroceryListController";

interface IGroceryListProviderProps extends PropsWithChildren {
  listId: string;
}

/** Mount under `HouseholdScope`. */
export function GroceryListProvider({
  listId,
  children,
}: IGroceryListProviderProps) {
  const store = useGroceryListController(listId);
  return (
    <GroceryListStoreContext value={store}>{children}</GroceryListStoreContext>
  );
}
