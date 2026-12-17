import type { IOfflineEntry, IOfflineStore } from "./IOfflineStore";

const databaseName = "household-hub-offline";
const storeName = "reads";

/** Persistent cache entries shared across page reloads. */
export class IndexedDbOfflineStore implements IOfflineStore {
  private database?: Promise<IDBDatabase>;

  private open(): Promise<IDBDatabase> {
    return (this.database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(storeName);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));
  }

  private async request<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const database = await this.open();
    return new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      const request = action(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  get(key: string): Promise<IOfflineEntry | undefined> {
    return this.request("readonly", (store) => store.get(key));
  }

  async set(key: string, entry: IOfflineEntry): Promise<void> {
    await this.request("readwrite", (store) => store.put(entry, key));
  }

  async clear(): Promise<void> {
    await this.request("readwrite", (store) => store.clear());
  }
}
