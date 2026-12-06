import { UnprocessableError } from "../../../errors";

export class InvalidAssigneeError extends UnprocessableError {
  constructor() {
    super("Assignee must belong to this household", "INVALID_ASSIGNEE");
  }
}
