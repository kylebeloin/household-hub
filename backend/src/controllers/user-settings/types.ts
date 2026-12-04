import type { UserSettingsService } from "../../services/user-settings";

export type IUserSettingsService = Pick<UserSettingsService, "get" | "update">;
