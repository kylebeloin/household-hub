import type { IOfflineEntry, IOfflineStore } from "./IOfflineStore";
import type { IUserSession } from "./IUserSession";

/** Keeps entries for the life of the page: tests, and browsers without IndexedDB. */
export class MemoryOfflineStore implements IOfflineStore {
  private readonly entries = new Map<string, IOfflineEntry>();
  private session: IUserSession | null = null;

  async get(key: string): Promise<IOfflineEntry | undefined> {
    return this.entries.get(key);
  }

  async set(key: string, entry: IOfflineEntry): Promise<void> {
    this.entries.set(key, entry);
  }

  async deleteMatching(matches: (key: string) => boolean): Promise<void> {
    for (const key of this.entries.keys()) {
      if (matches(key)) this.entries.delete(key);
    }
  }

  async clear(): Promise<void> {
    this.entries.clear();
  }

  async getSession(): Promise<unknown> {
    return this.session;
  }

  async setSession(session: IUserSession | null): Promise<void> {
    this.session = session;
  }
}
