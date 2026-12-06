import type { IUserSettings } from "../../models/user-settings";

/** Select expression for an `IUserSettings` over a LEFT JOIN of `user_settings s`. */
export const settingsJson = `json_build_object('color', s.color, 'avatarUrl', NULL::text, 'timezone', s.timezone)`;

/** What a user without a `user_settings` row reads as. */
export const defaultSettings: IUserSettings = {
  color: null,
  avatarUrl: null,
  timezone: null,
};
