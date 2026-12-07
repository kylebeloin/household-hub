import { GroceryService } from "../../services/grocery";
import { useHouseholdResource, type HouseholdLoader } from "../household";
import type { IGroceryList } from "../../models";

const listOpen: HouseholdLoader<IGroceryList[]> = (household, signal) =>
  GroceryService.search(household.id, { status: "open" }, signal);

/** Owns the household's open grocery lists, newest first. Read-only; list writes go through `GroceryListProvider`. */
export function useOpenGroceryListsController() {
  const { promise, refresh, isRefreshing } = useHouseholdResource(
    "grocery-open-lists",
    listOpen,
  );
  return { promise, refresh, isRefreshing };
}

export type OpenGroceryListsStore = ReturnType<
  typeof useOpenGroceryListsController
>;
