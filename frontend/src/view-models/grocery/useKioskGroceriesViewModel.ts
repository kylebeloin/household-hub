import { useOpenGroceryLists } from "../../contexts/grocery";
import type { IGroceryList } from "../../models";

const remaining = (list: IGroceryList) => list.itemCount - list.checkedCount;

/** The kiosk shows the open list with the most left to buy (the newest on a tie) and how many others there are. */
export function useKioskGroceriesViewModel() {
  const open = useOpenGroceryLists();
  const current = open.reduce<IGroceryList | null>(
    (best, list) => (!best || remaining(list) > remaining(best) ? list : best),
    null,
  );
  return {
    current,
    moreCount: Math.max(open.length - 1, 0),
  };
}
