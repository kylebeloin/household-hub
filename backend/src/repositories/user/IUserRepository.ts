import type { IUser, IUserCredentials } from "../../models/user";
import type { ICreateUser } from "./ICreateUser";

export interface IUserRepository {
  create(input: ICreateUser): Promise<IUser>;
  findByEmail(email: string): Promise<IUserCredentials | null>;
  findById(id: string): Promise<IUser | null>;
  findCredentialsById(id: string): Promise<IUserCredentials | null>;
  findSessionUser(id: string, version: number): Promise<IUser | null>;
  changePassword(
    id: string,
    oldHash: string,
    newHash: string,
  ): Promise<boolean>;
  resetPassword(email: string, newHash: string): Promise<boolean>;
  revokeSessions(id: string): Promise<void>;
}
