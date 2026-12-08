import { useGroceryList, useGroceryListStore } from "../../contexts/grocery";
import { groupByCategory } from "../grocery";
import type { ICheckItem } from "./ICheckItem";

/** What is left to buy on one list, in aisle (category) order. */
export function useGroceryChecklistViewModel() {
  const list = useGroceryList();
  const store = useGroceryListStore();
  const unchecked = list.items.filter((item) => item.checkedAt === null);

  return {
    items: groupByCategory(unchecked)
      .flatMap((group) => group.items)
      .map((item): ICheckItem => ({
        key: `grocery-${item.id}`,
        title: item.quantity ? `${item.name} · ${item.quantity}` : item.name,
        check: () => store.updateItem(item.id, { checked: true }),
        uncheck: () => store.updateItem(item.id, { checked: false }),
      })),
  };
}
