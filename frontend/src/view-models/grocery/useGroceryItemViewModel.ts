import { useGroceryListStore } from "../../contexts/grocery";
import type { IGroceryItem, IGroceryItemUpdate } from "../../models";
import { useGroceryCommand } from "./useGroceryCommand";

/** Commands for one grocery item; each resolves to an error message or `null`. */
export function useGroceryItemViewModel(item: IGroceryItem) {
  const store = useGroceryListStore();
  const { act, isPending } = useGroceryCommand(
    "We couldn't change this item. Please try again.",
  );
  const isChecked = item.checkedAt !== null;

  return {
    isChecked,
    disabled: isPending || store.isRefreshing,
    toggle: () => act(() => store.updateItem(item.id, { checked: !isChecked })),
    /** Unchecks it whatever this render last saw; for undo after the item has moved. */
    uncheck: () => act(() => store.updateItem(item.id, { checked: false })),
    remove: () => act(() => store.removeItem(item.id)),
    /** For a `Form`: throws on failure. */
    edit: (input: IGroceryItemUpdate) => store.updateItem(item.id, input),
  };
}
