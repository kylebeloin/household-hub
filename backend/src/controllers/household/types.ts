import type { HouseholdService } from "../../services/household";

export type IHouseholdService = Pick<
  HouseholdService,
  | "get"
  | "listMembers"
  | "create"
  | "update"
  | "delete"
  | "addMember"
  | "updateMember"
  | "resetMemberPassword"
  | "removeMember"
>;
