import type { IUser, IUserCredentials } from "../../models/user";
import { defaultSettings } from "../user-settings";
import type { ICreateUser } from "./ICreateUser";
import type { IUserRepository } from "./IUserRepository";

/** Holds a single user in memory. */
export class MockPostgresUserRepository implements IUserRepository {
  credentials: IUserCredentials | null = null;
  lookups = 0;

  async create(input: ICreateUser): Promise<IUser> {
    const user: IUser = {
      id: input.id,
      householdId: input.householdId,
      email: input.email,
      displayName: input.displayName,
      role: input.role,
      createdAt: new Date().toISOString(),
      settings: defaultSettings,
    };
    this.credentials = {
      user,
      passwordHash: input.passwordHash,
      sessionVersion: 0,
    };
    return user;
  }

  async findByEmail(email: string): Promise<IUserCredentials | null> {
    return this.credentials?.user.email === email ? this.credentials : null;
  }

  async findById(id: string): Promise<IUser | null> {
    this.lookups++;
    return this.credentials?.user.id === id ? this.credentials.user : null;
  }

  async findCredentialsById(id: string): Promise<IUserCredentials | null> {
    return this.credentials?.user.id === id ? this.credentials : null;
  }

  async findSessionUser(id: string, version: number): Promise<IUser | null> {
    this.lookups++;
    return this.credentials?.user.id === id &&
      this.credentials.sessionVersion === version
      ? this.credentials.user
      : null;
  }

  async changePassword(
    id: string,
    oldHash: string,
    newHash: string,
  ): Promise<boolean> {
    if (
      this.credentials?.user.id !== id ||
      this.credentials.passwordHash !== oldHash
    )
      return false;
    this.credentials.passwordHash = newHash;
    this.credentials.sessionVersion++;
    return true;
  }

  async resetPassword(email: string, newHash: string): Promise<boolean> {
    if (this.credentials?.user.email !== email) return false;
    this.credentials.passwordHash = newHash;
    this.credentials.sessionVersion++;
    return true;
  }

  async revokeSessions(id: string): Promise<void> {
    if (this.credentials?.user.id === id) this.credentials.sessionVersion++;
  }
}
