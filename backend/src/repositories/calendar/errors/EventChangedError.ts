import { ConflictError } from "../../../errors";

/** The event changed between being read and written. */
export class EventChangedError extends ConflictError {
  constructor() {
    super("Event changed", "EVENT_CHANGED");
  }
}
