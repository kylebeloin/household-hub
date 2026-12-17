import type { IOfflineEntry, IOfflineStore } from "./IOfflineStore";

/** Keeps entries for the life of the page: tests, and browsers without IndexedDB. */
export class MemoryOfflineStore implements IOfflineStore {
  private readonly entries = new Map<string, IOfflineEntry>();

  async get(key: string): Promise<IOfflineEntry | undefined> {
    return this.entries.get(key);
  }

  async set(key: string, entry: IOfflineEntry): Promise<void> {
    this.entries.set(key, entry);
  }

  async clear(): Promise<void> {
    this.entries.clear();
  }
}
