import { ConflictError } from "../../../errors";

export class ChoreAlreadyResolvedError extends ConflictError {
  constructor() {
    super("This chore was already done or skipped", "CHORE_ALREADY_RESOLVED");
  }
}
