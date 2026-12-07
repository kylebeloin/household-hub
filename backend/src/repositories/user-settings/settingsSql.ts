import type { IUserSettings } from "../../models/user-settings";

// Preferences left behind in a former household are ignored.
const hiddenCalendarIds = `COALESCE((SELECT json_agg(p.calendar_id ORDER BY p.calendar_id)
  FROM user_calendar_preferences p JOIN calendars c ON c.id = p.calendar_id
  WHERE p.user_id = u.id AND p.hidden AND c.household_id = u.household_id), '[]'::json)`;

/** Select expression for an `IUserSettings` over `users u` LEFT JOIN `user_settings s`. */
export const settingsJson = `json_build_object('color', s.color, 'avatarUrl', NULL::text,
  'timezone', s.timezone, 'hiddenCalendarIds', ${hiddenCalendarIds})`;

/** What a user without a `user_settings` row reads as. */
export const defaultSettings: IUserSettings = {
  color: null,
  avatarUrl: null,
  timezone: null,
  hiddenCalendarIds: [],
};
