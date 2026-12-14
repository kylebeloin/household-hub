import { ConflictError } from "../../../errors";

export class DuplicateTodoListNameError extends ConflictError {
  constructor() {
    super("A to-do list with that name already exists", "TODO_LIST_NAME_TAKEN");
  }
}
