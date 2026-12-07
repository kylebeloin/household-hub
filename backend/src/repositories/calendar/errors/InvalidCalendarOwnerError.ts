import { UnprocessableError } from "../../../errors";

export class InvalidCalendarOwnerError extends UnprocessableError {
  constructor() {
    super("Owner must belong to this household", "INVALID_CALENDAR_OWNER");
  }
}
