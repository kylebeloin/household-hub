import { StaleContextError } from "../../errors";

export class HouseholdContextChangedError extends StaleContextError {
  constructor() {
    super("Household context changed");
  }
}
