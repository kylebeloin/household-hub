import { z } from "zod";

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
  color: string | null;
}

export interface IHouseholdInput {
  name: string;
  timezone: string;
}

export interface IHouseholdMemberInput {
  email: string;
  displayName: string;
  password: string;
}

export const householdSchema = z.object({
  id: z.string(),
  name: z.string(),
  timezone: z.string(),
  ownerUserId: z.string().nullable(),
}) satisfies z.ZodType<IHousehold>;

export const householdMemberSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  role: z.enum(["admin", "member"]),
  color: z.string().nullable(),
}) satisfies z.ZodType<IHouseholdMember>;
