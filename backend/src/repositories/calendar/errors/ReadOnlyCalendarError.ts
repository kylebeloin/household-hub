import { ForbiddenError } from "../../../errors";

export class ReadOnlyCalendarError extends ForbiddenError {
  constructor() {
    super("Calendar is read-only", "CALENDAR_READ_ONLY");
  }
}
