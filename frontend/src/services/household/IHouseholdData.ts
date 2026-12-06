import type { IHousehold, IHouseholdMember } from "../../models";

/** The household the signed-in user belongs to, with its members. */
export interface IHouseholdData extends IHousehold {
  members: IHouseholdMember[];
}
