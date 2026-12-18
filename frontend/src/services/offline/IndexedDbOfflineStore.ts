import type { IOfflineEntry, IOfflineStore } from "./IOfflineStore";
import type { IUserSession } from "./IUserSession";

const databaseName = "household-hub-offline";
const storeName = "reads";
const sessionStoreName = "session";
const sessionKey = "current";

/** Persistent cache entries shared across page reloads. */
export class IndexedDbOfflineStore implements IOfflineStore {
  private database?: Promise<IDBDatabase>;

  private open(): Promise<IDBDatabase> {
    return (this.database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 2);
      let blocked = false;
      request.onupgradeneeded = (event) => {
        if (event.oldVersion === 0) request.result.createObjectStore(storeName);
        request.result.createObjectStore(sessionStoreName);
      };
      request.onblocked = () => {
        blocked = true;
        reject(
          new Error("Close older Household Hub tabs to update offline storage"),
        );
      };
      request.onsuccess = () => {
        const database = request.result;
        if (blocked) {
          database.close();
          this.database = undefined;
          return;
        }
        database.onversionchange = () => {
          database.close();
          this.database = undefined;
        };
        resolve(database);
      };
      request.onerror = () => reject(request.error);
    }));
  }

  private async request<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>,
    name = storeName,
  ): Promise<T> {
    const database = await this.open();
    return new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(name, mode);
      const request = action(transaction.objectStore(name));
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

  async deleteMatching(matches: (key: string) => boolean): Promise<void> {
    const database = await this.open();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, "readwrite");
      const request = transaction.objectStore(storeName).openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (typeof cursor.key === "string" && matches(cursor.key))
          cursor.delete();
        cursor.continue();
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  async clear(): Promise<void> {
    await this.request("readwrite", (store) => store.clear());
  }

  getSession(): Promise<unknown> {
    return this.request(
      "readonly",
      (store) => store.get(sessionKey),
      sessionStoreName,
    );
  }

  async setSession(session: IUserSession | null): Promise<void> {
    if (session)
      await this.request(
        "readwrite",
        (store) => store.put(session, sessionKey),
        sessionStoreName,
      );
    else
      await this.request(
        "readwrite",
        (store) => store.delete(sessionKey),
        sessionStoreName,
      );
  }
}
