import type { UserRole } from "./UserRole";

export interface IUser {
  id: string;
  householdId: string | null;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
}
