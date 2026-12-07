import type { IGroceryList } from "../../models";
import { useRequiredContext } from "../../utils/resource";
import { OpenGroceryListsContext } from "./OpenGroceryListsContext";

/** The household's open grocery lists, newest first. Use below `ResolveOpenGroceryLists`. */
export function useOpenGroceryLists(): IGroceryList[] {
  return useRequiredContext(
    OpenGroceryListsContext,
    "useOpenGroceryLists",
    "ResolveOpenGroceryLists",
  ).value;
}
