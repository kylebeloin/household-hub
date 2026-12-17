import { OfflineCache, type IOfflineReadPolicy } from "./OfflineCache";

type AsyncMethod<TThis, TArgs extends unknown[], TResult> = (
  this: TThis,
  ...args: TArgs
) => Promise<TResult>;

/**
 * Caches a service method's result for offline use (see {@link OfflineCache}).
 * The policy's `key` receives the method's arguments, so the compiler checks
 * it against the method it decorates.
 *
 * @example
 * ```ts
 * @offlineRead({ resource: "events", version: 1, schema, key: (householdId, range) => ... })
 * async list(householdId: string, range: IRange, signal?: AbortSignal) { ... }
 * ```
 */
export function offlineRead<TArgs extends unknown[], TResult>(
  policy: IOfflineReadPolicy<TArgs, TResult>,
  cache?: OfflineCache,
) {
  return function <TThis>(
    load: AsyncMethod<TThis, TArgs, TResult>,
  ): AsyncMethod<TThis, TArgs, TResult> {
    return function (this: TThis, ...args: TArgs) {
      return (cache ?? OfflineCache.instance).read(policy, args, () =>
        load.apply(this, args),
      );
    };
  };
}
