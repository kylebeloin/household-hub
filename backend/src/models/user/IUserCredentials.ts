import type { IUser } from "./IUser";
/**
 * Represents the credentials associated with a user, including the user object and password hash.
 */
export interface IUserCredentials {
  user: IUser;
  passwordHash: string;
  sessionVersion: number;
}
