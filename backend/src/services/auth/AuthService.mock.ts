import type { IUser } from "../../models/user";
import type { IAuthService } from "./IAuthService";

/** Wraps a real auth service so a session can be made to resolve to a user that the database no longer agrees with. */
export class MockAuthService implements IAuthService {
  staleSession: { token: string; user: IUser } | null = null;

  constructor(private readonly auth: IAuthService) {}

  login(email: string, password: string) {
    return this.auth.login(email, password);
  }

  async currentSession(token: string) {
    return this.staleSession?.token === token
      ? { user: this.staleSession.user, expiresAt: 2_000_000_000 }
      : this.auth.currentSession(token);
  }

  changePassword(id: string, currentPassword: string, newPassword: string) {
    return this.auth.changePassword(id, currentPassword, newPassword);
  }

  revokeSessions(id: string) {
    return this.auth.revokeSessions(id);
  }
}
