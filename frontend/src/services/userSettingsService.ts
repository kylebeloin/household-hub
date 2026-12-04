import {
  userSettingsSchema,
  type IUserSettings,
  type IUserSettingsInput,
} from "../models";
import { zodValidate } from "../utils/validation";

const OK = 200;

async function readSettings(response: Response): Promise<IUserSettings> {
  if (response.status !== OK) throw new Error("User settings request failed");
  const [settings, error] = zodValidate(
    await response.json(),
    userSettingsSchema,
  );
  if (error) throw error;
  return settings;
}

export class UserSettingsService {
  static async getSettings(signal?: AbortSignal): Promise<IUserSettings> {
    const response = await fetch("/api/me/settings", {
      signal,
      credentials: "same-origin",
      cache: "no-store",
    });
    return readSettings(response);
  }

  static async update(
    input: IUserSettingsInput,
    signal?: AbortSignal,
  ): Promise<IUserSettings> {
    const response = await fetch("/api/me/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal,
      credentials: "same-origin",
      cache: "no-store",
    });
    return readSettings(response);
  }
}
