import type { IHousehold, IHouseholdMember } from "../../models";

export interface IHouseholdData {
  household: IHousehold;
  members: IHouseholdMember[];
}
