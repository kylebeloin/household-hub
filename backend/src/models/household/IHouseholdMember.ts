import type { HouseholdRole } from "./HouseholdRole";

export interface IHouseholdMember {
  id: string;
  email: string;
  displayName: string;
  role: HouseholdRole;
  color: string | null;
}
