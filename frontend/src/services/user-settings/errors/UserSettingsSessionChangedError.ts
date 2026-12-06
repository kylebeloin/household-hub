export class UserSettingsSessionChangedError extends Error {
  constructor() {
    super("Session changed");
  }
}
