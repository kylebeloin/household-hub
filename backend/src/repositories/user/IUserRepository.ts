import type { IUser, IUserCredentials } from "../../models/user";
import type { ICreateUser } from "./ICreateUser";

export interface IUserRepository {
  create(input: ICreateUser): Promise<IUser>;
  findByEmail(email: string): Promise<IUserCredentials | null>;
  findById(id: string): Promise<IUser | null>;
}
