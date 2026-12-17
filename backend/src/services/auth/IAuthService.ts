import type { IUser } from "../../models/user";

export interface IAuthenticatedSession {
  user: IUser;
  /** The expiry from the signed session, in Unix seconds. */
  expiresAt: number;
}

export interface IAuthService {
  login(
    email: string,
    password: string,
  ): Promise<(IAuthenticatedSession & { token: string }) | null>;
  currentSession(token: string): Promise<IAuthenticatedSession | null>;
  changePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<boolean>;
  revokeSessions(id: string): Promise<void>;
}
