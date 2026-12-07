import { useGroceryOverview } from "../../contexts/grocery";

/** The kiosk shows the newest open list and how many others there are. */
export function useKioskGroceriesViewModel() {
  const { open } = useGroceryOverview();
  return {
    current: open[0] ?? null,
    moreCount: Math.max(open.length - 1, 0),
  };
}
