import type { PropsWithChildren } from "react";
import { OpenGroceryListsStoreContext } from "./OpenGroceryListsContext";
import { useOpenGroceryListsController } from "./useOpenGroceryListsController";

/** Mount under `HouseholdScope`. */
export function OpenGroceryListsProvider({ children }: PropsWithChildren) {
  const store = useOpenGroceryListsController();
  return (
    <OpenGroceryListsStoreContext value={store}>
      {children}
    </OpenGroceryListsStoreContext>
  );
}
