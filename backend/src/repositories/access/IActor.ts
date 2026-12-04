import type { UserRole } from "../../models/user";

/** The signed-in user as the database sees them right now, not as the session remembers them. */
export interface IActor {
  householdId: string | null;
  role: UserRole;
}
