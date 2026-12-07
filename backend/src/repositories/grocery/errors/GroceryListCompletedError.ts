import { ConflictError } from "../../../errors";

export class GroceryListCompletedError extends ConflictError {
  constructor() {
    super("Grocery list is completed", "GROCERY_LIST_COMPLETED");
  }
}
