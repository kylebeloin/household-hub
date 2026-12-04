import type { IUser, IUserSettings } from "../models";
import {
  UserSettingsService,
  UserSettingsSessionChangedError,
} from "../services/userSettingsService";
import { useResource } from "./useResource";

interface ISettingsLoader {
  load: (signal: AbortSignal) => Promise<IUserSettings>;
  clearSessionError: () => void;
}

const loaders = new WeakMap<Promise<IUser | null>, ISettingsLoader>();

function createLoader(userId: string): ISettingsLoader {
  let sessionError: UserSettingsSessionChangedError | null = null;
  return {
    load: async (signal: AbortSignal) => {
      if (sessionError) throw sessionError;
      try {
        const settings = await UserSettingsService.getSettings(signal);
        if (settings.userId !== userId)
          throw new UserSettingsSessionChangedError();
        return settings;
      } catch (error) {
        if (error instanceof UserSettingsSessionChangedError)
          sessionError = error;
        throw error;
      }
    },
    clearSessionError: () => (sessionError = null),
  };
}

export function useUserSettingsViewModel(
  userId: string,
  userPromise: Promise<IUser | null>,
) {
  let loader = loaders.get(userPromise);
  if (!loader) {
    loader = createLoader(userId);
    loaders.set(userPromise, loader);
  }
  const { promise, refresh, isRefreshing, replace } = useResource(loader.load);
  return {
    settingsPromise: promise,
    refresh,
    isRefreshing,
    replace,
    clearSessionError: loader.clearSessionError,
    update: UserSettingsService.update,
  };
}
