import { ConflictError } from "../errors";

/** The caller's expected user no longer matches the signed-in user. */
export class StaleUserError extends ConflictError {
  constructor() {
    super("User changed", "USER_CONTEXT_CHANGED");
  }
}
