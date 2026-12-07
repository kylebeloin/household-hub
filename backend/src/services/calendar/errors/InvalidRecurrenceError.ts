import { UnprocessableError } from "../../../errors";

export class InvalidRecurrenceError extends UnprocessableError {
  constructor() {
    super(
      "Recurrence must produce occurrences starting with the event's start",
      "INVALID_RECURRENCE",
    );
  }
}
