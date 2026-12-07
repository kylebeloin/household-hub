import { ConflictError } from "../../../errors";

export class ChoreNotReopenableError extends ConflictError {
  constructor() {
    super(
      "Only the chore's latest done or skipped occurrence can be undone",
      "CHORE_NOT_REOPENABLE",
    );
  }
}
