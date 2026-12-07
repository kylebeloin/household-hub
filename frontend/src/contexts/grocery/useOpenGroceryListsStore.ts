import { useRequiredContext } from "../../utils/resource";
import { OpenGroceryListsStoreContext } from "./OpenGroceryListsContext";
import type { OpenGroceryListsStore } from "./useOpenGroceryListsController";

/** The open-lists resource, without resolving it. */
export function useOpenGroceryListsStore(): OpenGroceryListsStore {
  return useRequiredContext(
    OpenGroceryListsStoreContext,
    "useOpenGroceryListsStore",
    "OpenGroceryListsProvider",
  );
}
