import { z } from "zod";
import {
  userSettingsSchema,
  type IUserSettings,
  type IUserSettingsInput,
} from "../models";
import { HttpStatus } from "../utils/http";
import { zodValidate } from "../utils/validation";

const userContextChangedSchema = z.object({
  code: z.literal("USER_CONTEXT_CHANGED"),
});

export class UserSettingsSessionChangedError extends Error {
  constructor() {
    super("Session changed");
  }
}

export class UserSettingsService {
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
    if (response.status === HttpStatus.Unauthorized) {
      throw new UserSettingsSessionChangedError();
    }
    if (response.status === HttpStatus.Conflict) {
      const body: unknown = await response.json().catch(() => null);
      const [, contextError] = zodValidate(body, userContextChangedSchema);
      if (!contextError) throw new UserSettingsSessionChangedError();
    }
    if (response.status !== HttpStatus.Ok) {
      throw new Error("User settings request failed");
    }
    const [settings, error] = zodValidate(
      await response.json(),
      userSettingsSchema,
    );
    if (error) throw error;
    return settings;
  }
}
