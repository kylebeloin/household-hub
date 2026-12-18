import { ConflictError } from "../../../errors";

export class DefaultTodoListError extends ConflictError {
  constructor() {
    super("The default to-do list cannot be changed", "DEFAULT_TODO_LIST");
  }
}
