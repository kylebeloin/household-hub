import type { IUser } from "../../models/user";
import type { IAuthService } from "./IAuthService";

/** Wraps a real auth service so a session can be made to resolve to a user that the database no longer agrees with. */
export class MockAuthService implements IAuthService {
  staleSession: { token: string; user: IUser } | null = null;

  constructor(private readonly auth: IAuthService) {}

  login(email: string, password: string) {
    return this.auth.login(email, password);
  }

  async currentUser(token: string): Promise<IUser | null> {
    return this.staleSession?.token === token
      ? this.staleSession.user
      : this.auth.currentUser(token);
  }

  changePassword(id: string, currentPassword: string, newPassword: string) {
    return this.auth.changePassword(id, currentPassword, newPassword);
  }

  revokeSessions(id: string) {
    return this.auth.revokeSessions(id);
  }
}
