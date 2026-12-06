import { UserRole } from "../../models/user";
import type { IAccessPolicy } from "./IAccessPolicy";

/** Shared policies for `withActor`; define a local one when a feature needs a different rule. */
export const Access = {
  /** Any existing user. */
  any: {},
  adminOnly: { role: UserRole.Admin },
  householdMember: { inHousehold: true },
  /** An admin, or the owner of the household they belong to. */
  householdOwnerOrAdmin: { inHousehold: true, ownerUnlessAdmin: true },
} as const satisfies Record<string, IAccessPolicy>;
