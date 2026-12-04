import { z } from "zod";

export interface IUserSettings {
  userId: string;
  color: string | null;
  avatarUrl: string | null;
  timezone: string | null;
}

export interface IUserSettingsInput {
  color?: string | null;
  timezone?: string | null;
}

export const userSettingsSchema = z.object({
  userId: z.string(),
  color: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  timezone: z.string().nullable(),
}) satisfies z.ZodType<IUserSettings>;
