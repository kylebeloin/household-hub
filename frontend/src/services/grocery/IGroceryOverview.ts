import type { IGroceryList } from "../../models";

/** What the groceries page shows: open lists, past trips matching a search, and the tags in use. */
export interface IGroceryOverview {
  open: IGroceryList[];
  completed: IGroceryList[];
  tags: string[];
}
