export const HouseholdRole = {
  Admin: "admin",
  Member: "member",
} as const;

export type HouseholdRole = (typeof HouseholdRole)[keyof typeof HouseholdRole];
