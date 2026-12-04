export interface IHousehold {
  id: string;
  name: string;
  timezone: string;
  ownerUserId: string | null;
}

export interface IHouseholdMember {
  id: string;
  email: string;
  displayName: string;
  role: "admin" | "member";
}
