import { UnprocessableError } from "../../../errors";

export class InvalidOccurrenceError extends UnprocessableError {
  constructor() {
    super(
      "An occurrence must keep its series' all-day setting",
      "INVALID_OCCURRENCE",
    );
  }
}
