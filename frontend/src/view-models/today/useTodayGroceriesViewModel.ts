import { useOpenGroceryLists } from "../../contexts/grocery";

/** Non-empty open grocery lists, newest first. */
export function useTodayGroceriesViewModel() {
  const lists = useOpenGroceryLists();
  return {
    lists: lists.filter((list) => list.itemCount > 0),
  };
}
