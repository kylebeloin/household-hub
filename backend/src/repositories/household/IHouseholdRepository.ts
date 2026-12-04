import type { IHousehold, IHouseholdMember } from "../../models/household";
import type { HouseholdResult } from "./HouseholdResult";
import type { IHouseholdData } from "./IHouseholdData";
import type { INewHouseholdMember } from "./INewHouseholdMember";

export interface IHouseholdRepository {
  get(actorId: string): Promise<HouseholdResult<IHousehold>>;
  listMembers(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<HouseholdResult<IHouseholdMember[]>>;
  create(
    actorId: string,
    id: string,
    data: IHouseholdData,
  ): Promise<HouseholdResult<IHousehold>>;
  update(
    actorId: string,
    data: Partial<IHouseholdData>,
    expectedHouseholdId?: string,
  ): Promise<HouseholdResult<IHousehold>>;
  delete(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<HouseholdResult<null>>;
  addMember(
    actorId: string,
    data: INewHouseholdMember,
    expectedHouseholdId?: string,
  ): Promise<HouseholdResult<IHouseholdMember>>;
}
