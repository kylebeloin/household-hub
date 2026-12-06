import type { IUserSettings } from "../user-settings";
import type { HouseholdRole } from "./HouseholdRole";

export interface IHouseholdMember {
  id: string;
  email: string;
  displayName: string;
  role: HouseholdRole;
  settings: IUserSettings;
}
