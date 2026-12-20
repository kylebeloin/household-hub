import type { ZodType } from "zod";
import { zodValidate } from "../../utils/validation";
import { NetworkError } from "../errors";
import { OfflineStatusService } from "../offline-status";
import { IndexedDbOfflineStore } from "./IndexedDbOfflineStore";
import type { IOfflineStore } from "./IOfflineStore";
import { userSessionSchema, type IUserSession } from "./IUserSession";
import { MemoryOfflineStore } from "./MemoryOfflineStore";
import { errorFields, LogService } from "../logging";

/** How one service read is cached: under which key, and how to trust what comes back. */
export interface IOfflineReadPolicy<TArgs extends unknown[], TResult> {
  /** Names the read; part of every key, so reads never share entries. */
  resource: string;
  /** Bump when the cached shape changes, so older entries are ignored. */
  version: number;
  /** Revalidates a cached value before it is returned. Must not transform. */
  schema: ZodType<TResult>;
  /** Every argument that changes the result (household, range, filters); never the signal. */
  key: (...args: TArgs) => string;
  /** Guards reads whose live result can be newer than their request scope. */
  matches?: (value: TResult, ...args: TArgs) => boolean;
}

export interface IOfflineInvalidation {
  resource: string;
  keyPrefix?: string;
}

/**
 * Network-first reads that fall back to the last good response, but only when
 * the request never reached the server. Every other failure (401, abort,
 * household change, invalid data) propagates unchanged.
 */
export class OfflineCache {
  static readonly instance = new OfflineCache(
    typeof indexedDB === "undefined"
      ? new MemoryOfflineStore()
      : new IndexedDbOfflineStore(),
  );

  // A read started before `clear()` must not write its result back afterwards.
  private generation = 0;
  private sessionRevision = 0;
  private lookupRevision = 0;
  private userId: string | null = null;
  private readonly resourceRevisions = new Map<string, Map<string, number>>();

  private readonly store: IOfflineStore;

  constructor(store: IOfflineStore) {
    this.store = store;
  }

  /** Sets the authenticated scope and invalidates pending session lookups. */
  setUser(userId: string | null): void {
    this.sessionRevision += 1;
    this.updateUserScope(userId);
  }

  /** Restores the last confirmed identity only while its session is unexpired. */
  async readSession(
    load: () => Promise<IUserSession | null>,
    signal: AbortSignal | undefined,
    restore: boolean,
  ): Promise<IUserSession | null> {
    const revision = this.sessionRevision;
    const lookup = restore ? ++this.lookupRevision : undefined;
    const isCurrent = () =>
      !signal?.aborted &&
      revision === this.sessionRevision &&
      (lookup === undefined || lookup === this.lookupRevision);

    let session: IUserSession | null;
    try {
      session = await load();
    } catch (error) {
      if (!restore || !(error instanceof NetworkError) || !isCurrent())
        throw error;
      OfflineStatusService.markOffline();
      const saved = await this.store
        .getSession()
        .catch((storageError: unknown) => {
          LogService.instance.warn("offline.session_read_failed", {
            ...errorFields(storageError),
          });
          throw error;
        });
      const [value, invalid] = zodValidate(saved, userSessionSchema);
      if (
        invalid ||
        value.expiresAt === null ||
        value.expiresAt * 1000 <= Date.now() ||
        !isCurrent()
      )
        throw error;
      this.updateUserScope(value.user.id);
      return value;
    }

    if (!isCurrent()) return session;
    if (!session) {
      if (restore) {
        this.updateUserScope(null);
        await this.forgetSession();
      }
      return null;
    }
    if (restore) this.updateUserScope(session.user.id);
    else this.setUser(session.user.id);
    OfflineStatusService.markOnline();
    await this.store
      .setSession(session.expiresAt === null ? null : session)
      .catch((error: unknown) =>
        LogService.instance.warn("offline.session_save_failed", {
          ...errorFields(error),
        }),
      );
    return session;
  }

  /** Drops the signed-out scope even if storage cleanup fails. */
  async endSession(): Promise<void> {
    this.setUser(null);
    await this.forgetSession();
  }

  private async forgetSession(): Promise<void> {
    await Promise.all([this.store.setSession(null), this.clear()]).catch(
      (error: unknown) => {
        LogService.instance.warn("offline.session_cleanup_failed", {
          ...errorFields(error),
        });
      },
    );
  }

  private updateUserScope(userId: string | null): void {
    if (this.userId === userId) return;
    this.userId = userId;
    this.generation += 1;
    this.resourceRevisions.clear();
    OfflineStatusService.clearSavedReadTime();
  }

  private resourceRevision(
    userId: string,
    resource: string,
    key: string,
  ): number {
    const scopes = this.resourceRevisions.get(
      JSON.stringify([userId, resource]),
    );
    if (!scopes) return 0;
    let revision = 0;
    for (const [prefix, value] of scopes) {
      if (key.startsWith(prefix)) revision = Math.max(revision, value);
    }
    return revision;
  }

  async read<TArgs extends unknown[], TResult>(
    policy: IOfflineReadPolicy<TArgs, TResult>,
    args: TArgs,
    load: () => Promise<TResult>,
  ): Promise<TResult> {
    const userId = this.userId;
    const readKey = policy.key(...args);
    const key = JSON.stringify([userId, policy.resource, readKey]);
    const generation = this.generation;
    const resourceRevision = userId
      ? this.resourceRevision(userId, policy.resource, readKey)
      : 0;
    try {
      const value = await load();
      OfflineStatusService.markOnline();
      if (
        userId &&
        generation === this.generation &&
        resourceRevision ===
          this.resourceRevision(userId, policy.resource, readKey) &&
        (!policy.matches || policy.matches(value, ...args))
      ) {
        const savedAt = new Date().toISOString();
        await this.store
          .set(key, { version: policy.version, savedAt, value })
          .then(() => OfflineStatusService.recordSavedRead(savedAt))
          .catch((error: unknown) => {
            LogService.instance.warn("offline.read_save_failed", {
              ...errorFields(error),
            });
          });
      }
      return value;
    } catch (error) {
      if (!(error instanceof NetworkError)) throw error;
      OfflineStatusService.markOffline();
      if (
        !userId ||
        generation !== this.generation ||
        resourceRevision !==
          this.resourceRevision(userId, policy.resource, readKey)
      )
        throw error;
      const entry = await this.store.get(key).catch((storageError: unknown) => {
        LogService.instance.warn("offline.read_load_failed", {
          ...errorFields(storageError),
        });
        throw error;
      });
      if (
        generation !== this.generation ||
        resourceRevision !==
          this.resourceRevision(userId, policy.resource, readKey)
      )
        throw error;
      if (entry?.version !== policy.version) throw error;
      const [value, invalid] = zodValidate(entry.value, policy.schema);
      if (invalid || (policy.matches && !policy.matches(value, ...args)))
        throw error;
      OfflineStatusService.markOffline(entry.savedAt);
      return value;
    }
  }

  /** Invalidates selected reads without discarding unrelated offline data. */
  async invalidate(
    invalidations: readonly IOfflineInvalidation[],
  ): Promise<void> {
    const userId = this.userId;
    if (!userId || invalidations.length === 0) return;

    const userResources = this.resourceRevisions;
    for (const { resource, keyPrefix = "" } of invalidations) {
      const resourceKey = JSON.stringify([userId, resource]);
      const scopes =
        userResources.get(resourceKey) ?? new Map<string, number>();
      scopes.set(keyPrefix, (scopes.get(keyPrefix) ?? 0) + 1);
      userResources.set(resourceKey, scopes);
    }

    OfflineStatusService.clearSavedReadTime();
    await this.store.deleteMatching((key) =>
      invalidations.some(({ resource, keyPrefix }) => {
        const prefix =
          keyPrefix === undefined
            ? `${JSON.stringify([userId, resource]).slice(0, -1)},`
            : JSON.stringify([userId, resource, keyPrefix]).slice(0, -2);
        return key.startsWith(prefix);
      }),
    );
  }

  /** Forgets every cached read: on sign-out and when the household changes. */
  async clear(): Promise<void> {
    this.generation += 1;
    OfflineStatusService.clearSavedReadTime();
    await this.store.clear();
  }
}
