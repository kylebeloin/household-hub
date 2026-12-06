import type { IUser, IUserSettingsInput } from "../models";
import { UserService } from "../services/userService";
import { UserSettingsService } from "../services/userSettingsService";
import { useResource } from "./useResource";

export function useUserViewModel() {
  const { promise, refresh, isRefreshing, replace } = useResource(
    UserService.getCurrentUser,
  );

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

  async function updateSettings(
    user: IUser,
    input: IUserSettingsInput,
  ): Promise<void> {
    const settings = await UserSettingsService.update(user.id, input);
    replace({ ...user, settings });
  }

  return {
    userPromise: promise,
    refresh,
    isRefreshing,
    login,
    logout,
    updateSettings,
  };
}
