import { StaleContextError } from "../../errors";

export class UserSettingsSessionChangedError extends StaleContextError {
  constructor() {
    super("Session changed");
  }
}
