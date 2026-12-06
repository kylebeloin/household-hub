import { z } from "zod";
import { userSettingsSchema, type IUserSettings } from "./userSettings";

export interface IUser {
  id: string;
  householdId: string | null;
  email: string;
  displayName: string;
  role: "admin" | "member";
  createdAt: string;
  settings: IUserSettings;
}

export const userSchema = z.object({
  id: z.string(),
  householdId: z.string().nullable(),
  email: z.string(),
  displayName: z.string(),
  role: z.enum(["admin", "member"]),
  createdAt: z.string(),
  settings: userSettingsSchema,
}) satisfies z.ZodType<IUser>;
