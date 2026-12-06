export class HouseholdContextChangedError extends Error {
  constructor() {
    super("Household context changed");
  }
}
