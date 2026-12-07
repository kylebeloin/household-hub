import type { IGroceryItem } from "./IGroceryItem";
import type { IGroceryList } from "./IGroceryList";

export interface IGroceryListDetail extends IGroceryList {
  items: IGroceryItem[];
}
