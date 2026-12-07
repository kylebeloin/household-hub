import { UnprocessableError } from "../../../errors";

export class InvalidAttendeeError extends UnprocessableError {
  constructor() {
    super("Attendees must belong to this household", "INVALID_ATTENDEE");
  }
}
