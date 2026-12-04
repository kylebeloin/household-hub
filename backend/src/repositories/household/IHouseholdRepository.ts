import type { IHousehold, IHouseholdMember } from "../../models/household";
import type { Result } from "../../utils/types";
import type { HouseholdError } from "./HouseholdError";
import type { IHouseholdData } from "./IHouseholdData";
import type { INewHouseholdMember } from "./INewHouseholdMember";

export interface IHouseholdRepository {
  get(actorId: string): Promise<Result<IHousehold, HouseholdError>>;
  listMembers(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<IHouseholdMember[], HouseholdError>>;
  create(
    actorId: string,
    id: string,
    data: IHouseholdData,
  ): Promise<Result<IHousehold, HouseholdError>>;
  update(
    actorId: string,
    data: Partial<IHouseholdData>,
    expectedHouseholdId?: string,
  ): Promise<Result<IHousehold, HouseholdError>>;
  delete(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, HouseholdError>>;
  addMember(
    actorId: string,
    data: INewHouseholdMember,
    expectedHouseholdId?: string,
  ): Promise<Result<IHouseholdMember, HouseholdError>>;
}
