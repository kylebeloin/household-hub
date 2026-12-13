import type { IUser } from "../../models/user";

export interface IAuthService {
  login(
    email: string,
    password: string,
  ): Promise<{ user: IUser; token: string } | null>;
  currentUser(token: string): Promise<IUser | null>;
  changePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<boolean>;
  revokeSessions(id: string): Promise<void>;
}
