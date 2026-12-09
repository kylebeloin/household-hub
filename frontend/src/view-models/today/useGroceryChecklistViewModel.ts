import { useGroceryList, useGroceryListStore } from "../../contexts/grocery";
import { groupByCategory } from "../grocery";
import type { ICheckItem } from "./ICheckItem";

/** Items on one open list, with checked items kept at the bottom. */
export function useGroceryChecklistViewModel() {
  const list = useGroceryList();
  const store = useGroceryListStore();

  return {
    items: groupByCategory(list.items)
      .flatMap((group) => group.items)
      .sort(
        (a, b) => Number(a.checkedAt !== null) - Number(b.checkedAt !== null),
      )
      .map((item): ICheckItem => ({
        key: `grocery-${item.id}`,
        title: item.quantity ? `${item.name} · ${item.quantity}` : item.name,
        isChecked: item.checkedAt !== null,
        isRefreshing: store.isRefreshing,
        check: () => store.updateItem(item.id, { checked: true }),
        uncheck: () => store.updateItem(item.id, { checked: false }),
      })),
  };
}
