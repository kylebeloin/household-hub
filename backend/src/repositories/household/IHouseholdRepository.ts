import type { IHousehold, IHouseholdMember } from "../../models/household";
import type { DomainError } from "../../errors";
import type { Result } from "../../utils/types";
import type { IHouseholdData } from "./IHouseholdData";
import type { INewHouseholdMember } from "./INewHouseholdMember";

export interface IHouseholdRepository {
  get(actorId: string): Promise<Result<IHousehold, DomainError>>;
  listMembers(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<IHouseholdMember[], DomainError>>;
  create(
    actorId: string,
    id: string,
    data: IHouseholdData,
  ): Promise<Result<IHousehold, DomainError>>;
  update(
    actorId: string,
    data: Partial<IHouseholdData>,
    expectedHouseholdId?: string,
  ): Promise<Result<IHousehold, DomainError>>;
  delete(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
  addMember(
    actorId: string,
    data: INewHouseholdMember,
    expectedHouseholdId?: string,
  ): Promise<Result<IHouseholdMember, DomainError>>;
  updateMember(
    actorId: string,
    id: string,
    data: { displayName?: string; role?: "admin" | "member" },
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
  resetMemberPassword(
    actorId: string,
    id: string,
    passwordHash: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
  removeMember(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
}
