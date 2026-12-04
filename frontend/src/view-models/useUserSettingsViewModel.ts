import type { IUser, IUserSettings } from "../models";
import { UserSettingsService } from "../services/userSettingsService";
import { useResource } from "./useResource";

const loaders = new WeakMap<
  Promise<IUser | null>,
  (signal: AbortSignal) => Promise<IUserSettings>
>();

export function useUserSettingsViewModel(
  userId: string,
  userPromise: Promise<IUser | null>,
) {
  let load = loaders.get(userPromise);
  if (!load) {
    load = async (signal: AbortSignal) => {
      const settings = await UserSettingsService.getSettings(signal);
      if (settings.userId !== userId) throw new Error("Session changed");
      return settings;
    };
    loaders.set(userPromise, load);
  }
  const { promise, refresh, isRefreshing, replace } = useResource(load);
  return {
    settingsPromise: promise,
    refresh,
    isRefreshing,
    replace,
    update: UserSettingsService.update,
  };
}
