import type { GroceryService } from "../../services/grocery";

export type IGroceryService = Pick<
  GroceryService,
  | "search"
  | "tags"
  | "get"
  | "createList"
  | "updateList"
  | "deleteList"
  | "createItem"
  | "updateItem"
  | "deleteItem"
>;
