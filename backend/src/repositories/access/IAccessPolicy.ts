import type { UserRole } from "../../models/user";

/** What an actor must satisfy before an action runs; every field is optional and they all apply together. */
export interface IAccessPolicy {
  /** The actor must hold exactly this role. */
  role?: UserRole;
  /** The actor must belong to a household. */
  inHousehold?: boolean;
  /** Unless the actor is an admin, they must own their household. */
  ownerUnlessAdmin?: boolean;
}
