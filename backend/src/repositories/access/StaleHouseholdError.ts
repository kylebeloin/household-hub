import { ConflictError } from "../../errors";

/** The caller's expected household no longer matches the one it belongs to. */
export class StaleHouseholdError extends ConflictError {
  constructor() {
    super("Household changed", "HOUSEHOLD_CONTEXT_CHANGED");
  }
}
