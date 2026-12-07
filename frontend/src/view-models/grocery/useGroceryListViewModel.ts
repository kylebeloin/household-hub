import { useNavigate } from "react-router";
import { useGroceryList, useGroceryListStore } from "../../contexts/grocery";
import type { IGroceryItemInput, IGroceryListUpdate } from "../../models";
import { categorySuggestions, groupByCategory } from "./groceryCategories";
import { groceryPath } from "./groceryPath";
import { useGroceryCommand } from "./useGroceryCommand";

const completedFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
});

/** One grocery list: unchecked items by category, then checked ones, progress and list-level commands. */
export function useGroceryListViewModel() {
  const list = useGroceryList();
  const store = useGroceryListStore();
  const navigate = useNavigate();
  const { act, isPending } = useGroceryCommand(
    "We couldn't change this list. Please try again.",
  );
  const isCompleted = list.completedAt !== null;
  const unchecked = list.items.filter((item) => item.checkedAt === null);
  const checked = list.items.filter((item) => item.checkedAt !== null);

  return {
    list,
    isCompleted,
    status: list.completedAt
      ? `Completed ${completedFormat.format(new Date(list.completedAt))}`
      : `${checked.length} of ${list.items.length} checked`,
    isEmpty: list.items.length === 0,
    groups: groupByCategory(unchecked),
    checked,
    categories: categorySuggestions(list.items),
    remaining: unchecked.length,
    isRefreshing: store.isRefreshing,
    refresh: store.refresh,
    disabled: isPending || store.isRefreshing,
    /** For a `Form`: throws on failure. */
    addItem: (input: IGroceryItemInput) => store.addItem(input),
    /** For a `Form`: throws on failure. */
    edit: (input: IGroceryListUpdate) => store.update(input),
    complete: () => act(() => store.update({ completed: true })),
    reopen: () => act(() => store.update({ completed: false })),
    remove: () =>
      act(async () => {
        await store.remove();
        await navigate("/groceries");
      }),
    shopAgain: () =>
      act(async () => {
        await navigate(groceryPath(await store.copy(list.name, list.tag)));
      }),
  };
}
