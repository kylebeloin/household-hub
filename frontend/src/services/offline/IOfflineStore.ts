import type { IUserSession } from "./IUserSession";

/** A cached read as stored: the policy version it was written under and when. */
export interface IOfflineEntry {
  version: number;
  savedAt: string;
  value: unknown;
}

/** Key-value persistence behind the offline cache. */
export interface IOfflineStore {
  get(key: string): Promise<IOfflineEntry | undefined>;
  set(key: string, entry: IOfflineEntry): Promise<void>;
  deleteMatching(matches: (key: string) => boolean): Promise<void>;
  clear(): Promise<void>;
  getSession(): Promise<unknown>;
  setSession(session: IUserSession | null): Promise<void>;
}
