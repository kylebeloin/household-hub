import type { UserRole } from "../../models/user";

export interface ICreateUser {
  id: string;
  householdId: string | null;
  email: string;
  displayName: string;
  role: UserRole;
  passwordHash: string;
}
