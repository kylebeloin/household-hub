import { UnprocessableError } from "../../../errors";

export class InvalidChoreMemberError extends UnprocessableError {
  constructor() {
    super("Assignees must belong to this household", "INVALID_ASSIGNEE");
  }
}
