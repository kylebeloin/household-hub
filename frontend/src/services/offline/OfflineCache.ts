import type { ZodType } from "zod";
import { zodValidate } from "../../utils/validation";
import { NetworkError } from "../errors";
import type { IOfflineStore } from "./IOfflineStore";
import { MemoryOfflineStore } from "./MemoryOfflineStore";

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
}

/**
 * Network-first reads that fall back to the last good response, but only when
 * the request never reached the server. Every other failure (401, abort,
 * household change, invalid data) propagates unchanged.
 */
export class OfflineCache {
  static readonly instance = new OfflineCache(new MemoryOfflineStore());

  // A read started before `clear()` must not write its result back afterwards.
  private generation = 0;

  private readonly store: IOfflineStore;

  constructor(store: IOfflineStore) {
    this.store = store;
  }

  async read<TArgs extends unknown[], TResult>(
    policy: IOfflineReadPolicy<TArgs, TResult>,
    args: TArgs,
    load: () => Promise<TResult>,
  ): Promise<TResult> {
    const key = `${policy.resource}:${policy.key(...args)}`;
    const generation = this.generation;
    try {
      const value = await load();
      if (generation === this.generation)
        // Storage failures (quota, private mode) never fail the read.
        await this.store
          .set(key, {
            version: policy.version,
            savedAt: new Date().toISOString(),
            value,
          })
          .catch(() => undefined);
      return value;
    } catch (error) {
      if (!(error instanceof NetworkError)) throw error;
      const entry = await this.store.get(key).catch(() => undefined);
      if (entry?.version !== policy.version) throw error;
      const [value, invalid] = zodValidate(entry.value, policy.schema);
      if (invalid) throw error;
      return value;
    }
  }

  /** Forgets every cached read: on sign-out and when the household changes. */
  async clear(): Promise<void> {
    this.generation += 1;
    await this.store.clear();
  }
}
