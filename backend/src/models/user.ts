export type UserRole = "admin" | "member";

export interface IUser {
  id: string;
  householdId: string | null;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
}

export interface IUserCredentials {
  user: IUser;
  passwordHash: string;
}
