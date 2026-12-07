import { z } from "zod";

export interface IUserSettings {
  color: string | null;
  avatarUrl: string | null;
  timezone: string | null;
  hiddenCalendarIds: string[];
}

export interface IUserSettingsInput {
  color?: string | null;
  timezone?: string | null;
  /** Replaces the whole hidden set. */
  hiddenCalendarIds?: string[];
}

export const userSettingsSchema = z.object({
  color: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  timezone: z.string().nullable(),
  hiddenCalendarIds: z.array(z.uuid()),
}) satisfies z.ZodType<IUserSettings>;
