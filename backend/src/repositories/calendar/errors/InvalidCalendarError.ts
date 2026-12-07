import { UnprocessableError } from "../../../errors";

export class InvalidCalendarError extends UnprocessableError {
  constructor() {
    super("Calendar must belong to this household", "INVALID_CALENDAR");
  }
}
