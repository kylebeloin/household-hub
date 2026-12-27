import type { IUser, IUserSettingsInput } from "../../models";
import { StaleContextError } from "../../services/errors";
import { UserService } from "../../services/user";
import { UserSettingsService } from "../../services/user-settings";
import { reportResourceFallback } from "../../services/logging";
import { useRefreshOnVisible, useResource } from "../../utils/resource";
import { tryCatch } from "../../utils/tryCatch";

/** Owns the signed-in user's resource and the writes that change it. */
export function useUserController() {
  const { promise, refresh, isRefreshing, replace } = useResource(
    UserService.getCurrentUser,
    { onFallback: (error) => reportResourceFallback("current_user", error) },
  );
  useRefreshOnVisible(refresh);

  async function login(email: string, password: string): Promise<boolean> {
    const user = await UserService.login(email, password);
    if (!user) return false;
    replace(user);
    return true;
  }

  async function logout(): Promise<void> {
    await UserService.logout();
    replace(null);
  }

  async function changePassword(
    user: IUser,
    currentPassword: string,
    newPassword: string,
  ): Promise<boolean> {
    const [changed, error] = await tryCatch(() =>
      UserService.changePassword(user.id, currentPassword, newPassword),
    );
    if (error) {
      if (error instanceof StaleContextError) refresh();
      throw error;
    }
    if (changed) replace(null);
    return changed;
  }

  async function logoutAll(user: IUser): Promise<void> {
    const [, error] = await tryCatch(() => UserService.logoutAll(user.id));
    if (error) {
      if (error instanceof StaleContextError) refresh();
      throw error;
    }
    replace(null);
  }

  async function updateSettings(
    user: IUser,
    input: IUserSettingsInput,
  ): Promise<void> {
    const [settings, error] = await tryCatch(() =>
      UserSettingsService.update(user.id, input),
    );
    if (error) {
      // A stale rejection means the signed-in user is no longer who we think.
      if (error instanceof StaleContextError) refresh();
      throw error;
    }
    replace({ ...user, settings });
  }

  return {
    promise,
    refresh,
    isRefreshing,
    login,
    logout,
    changePassword,
    logoutAll,
    updateSettings,
  };
}

export type UserStore = ReturnType<typeof useUserController>;
