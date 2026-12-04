import {
  userSettingsSchema,
  type IUserSettings,
  type IUserSettingsInput,
} from "../models";
import { zodValidate } from "../utils/validation";

const OK = 200;
const UNAUTHORIZED = 401;
const CONFLICT = 409;

export class UserSettingsSessionChangedError extends Error {
  constructor() {
    super("Session changed");
  }
}

async function readSettings(response: Response): Promise<IUserSettings> {
  if (response.status === UNAUTHORIZED) {
    throw new UserSettingsSessionChangedError();
  }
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
    expectedUserId: string,
    input: IUserSettingsInput,
    signal?: AbortSignal,
  ): Promise<IUserSettings> {
    const response = await fetch("/api/me/settings", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-Expected-User-Id": expectedUserId,
      },
      body: JSON.stringify(input),
      signal,
      credentials: "same-origin",
      cache: "no-store",
    });
    if (response.status === CONFLICT) {
      throw new UserSettingsSessionChangedError();
    }
    return readSettings(response);
  }
}
