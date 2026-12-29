import type {
  IGroceryItemInput,
  IGroceryItemUpdate,
  IGroceryListUpdate,
} from "../../models";
import { GroceryService } from "../../services/grocery";
import { useHouseholdResource } from "../household";

/** Owns one grocery list with its items, and the writes that change it. */
export function useGroceryListController(listId: string) {
  const { household, write, promise, refresh, isRefreshing } =
    useHouseholdResource(
      "grocery-list",
      (current, signal) => GroceryService.get(current.id, listId, signal),
      listId,
    );
  const id = household.id;

  return {
    promise,
    refresh,
    isRefreshing,
    update: (input: IGroceryListUpdate) =>
      write(() => GroceryService.updateList(id, listId, input)),
    // Nothing to reload: the list is gone.
    remove: () =>
      write(
        () => GroceryService.removeList(id, listId),
        () => {},
      ),
    /** Starts a new open list from this one; resolves to its id. */
    copy: async (name: string, tag: string | null) => {
      const created = GroceryService.createList(id, {
        name,
        tag,
        copyFromId: listId,
      });
      await write(
        () => created,
        () => {},
      );
      return (await created).id;
    },
    /** Resolves to the new item's id. */
    addItem: async (input: IGroceryItemInput) => {
      const created = GroceryService.createItem(id, listId, input);
      await write(() => created);
      return (await created).id;
    },
    updateItem: (itemId: string, input: IGroceryItemUpdate) =>
      write(() => GroceryService.updateItem(id, listId, itemId, input)),
    removeItem: (itemId: string) =>
      write(() => GroceryService.removeItem(id, listId, itemId)),
  };
}

export type GroceryListStore = ReturnType<typeof useGroceryListController>;
