import { useOpenGroceryLists } from "../../contexts/grocery";

/** Open grocery lists with something left to buy, newest first. */
export function useTodayGroceriesViewModel() {
  const lists = useOpenGroceryLists();
  return {
    lists: lists.filter((list) => list.checkedCount < list.itemCount),
  };
}
