import { getMethodValidation } from "../../utils/validation";
import type { IUserSession } from "./IUserSession";
import { OfflineCache, type IOfflineInvalidation } from "./OfflineCache";
import { errorFields, LogService } from "../logging";

type AsyncMethod<TThis, TArgs extends unknown[], TResult> = (
  this: TThis,
  ...args: TArgs
) => Promise<TResult>;

interface ICachedOptions<TArgs extends unknown[], TResult> {
  key: (...args: TArgs) => string;
  matches?: (result: TResult, ...args: TArgs) => boolean;
  version?: number;
}

interface IOfflineUserOptions<TArgs extends unknown[]> {
  signal: (...args: TArgs) => AbortSignal | undefined;
  restore?: boolean;
}

const cacheNamespace = Symbol("offlineCacheNamespace");

/** Attaches a stable cache namespace to a service class. */
export function cache(namespace: string) {
  if (namespace.length === 0)
    throw new TypeError("@cache requires a non-empty namespace");

  return function (serviceClass: { prototype: object }): void {
    Object.defineProperty(serviceClass, cacheNamespace, { value: namespace });
  };
}

function resourceName(service: object, method: string | symbol): string {
  const namespace = Object.getOwnPropertyDescriptor(
    service.constructor,
    cacheNamespace,
  )?.value;
  if (typeof namespace !== "string" || namespace.length === 0)
    throw new TypeError(
      "A service using @cached must declare @cache(namespace)",
    );
  return `${namespace}:${String(method)}`;
}

/** Caches a service method. Place directly above @validate with an output schema. */
export function cached<TArgs extends unknown[], TResult = unknown>(
  options: ICachedOptions<TArgs, TResult>,
  offlineCache: OfflineCache = OfflineCache.instance,
) {
  return function <TThis extends object, TMethodResult extends TResult>(
    load: AsyncMethod<TThis, TArgs, TMethodResult>,
    context: ClassMethodDecoratorContext<
      TThis,
      AsyncMethod<TThis, TArgs, TMethodResult>
    >,
  ): AsyncMethod<TThis, TArgs, TMethodResult> {
    const validation = getMethodValidation(load);
    if (!validation?.outputSchema)
      throw new TypeError(
        `@cached on ${String(context.name)} requires @validate with an output schema directly below it`,
      );

    const { outputSchema, validateInput, loadWithValidatedOutput } = validation;
    return async function (this: TThis, ...args: TArgs) {
      validateInput(args);
      return offlineCache.read(
        {
          resource: resourceName(this, context.name),
          version: options.version ?? 1,
          schema: outputSchema,
          key: options.key,
          matches: options.matches,
        },
        args,
        () => loadWithValidatedOutput.apply(this, args),
      );
    };
  };
}

/** Clears saved reads after a successful write without reporting the write as failed. */
export function invalidate<TThis, TArgs extends unknown[], TResult>(
  write: AsyncMethod<TThis, TArgs, TResult>,
  context: ClassMethodDecoratorContext<
    TThis,
    AsyncMethod<TThis, TArgs, TResult>
  >,
): AsyncMethod<TThis, TArgs, TResult> {
  return async function (this: TThis, ...args: TArgs) {
    const result = await write.apply(this, args);
    await OfflineCache.instance.clear().catch((error: unknown) => {
      LogService.instance.warn("offline.cache_clear_failed", {
        "offline.operation": String(context.name),
        ...errorFields(error),
      });
    });
    return result;
  };
}

/** Invalidates reads for the household after a successful write. */
export function invalidatesOfflineReads(
  select: (householdId: string) => readonly IOfflineInvalidation[],
) {
  return function <
    TThis,
    TArgs extends [householdId: string, ...rest: unknown[]],
    TResult,
  >(
    write: AsyncMethod<TThis, TArgs, TResult>,
    context: ClassMethodDecoratorContext<
      TThis,
      AsyncMethod<TThis, TArgs, TResult>
    >,
  ): AsyncMethod<TThis, TArgs, TResult> {
    return async function (this: TThis, ...args: TArgs) {
      const result = await write.apply(this, args);
      await OfflineCache.instance
        .invalidate(select(args[0]))
        .catch((error: unknown) => {
          LogService.instance.warn("offline.cache_invalidation_failed", {
            "offline.operation": String(context.name),
            ...errorFields(error),
          });
        });
      return result;
    };
  };
}

/** Records a live session. Only a current-user lookup may restore it offline. */
export function setsOfflineUser<TArgs extends unknown[]>(
  options: IOfflineUserOptions<TArgs>,
) {
  return function <TThis extends object>(
    load: AsyncMethod<TThis, TArgs, IUserSession | null>,
  ): AsyncMethod<TThis, TArgs, IUserSession | null> {
    return async function (this: TThis, ...args: TArgs) {
      return OfflineCache.instance.readSession(
        () => load.apply(this, args),
        options.signal(...args),
        options.restore ?? false,
      );
    };
  };
}

/** Ends the offline session after a successful session-ending operation. */
export function endsOfflineSession<TResult = void>(
  shouldEnd: (result: TResult) => boolean = () => true,
) {
  return function <TThis extends object, TArgs extends unknown[]>(
    write: AsyncMethod<TThis, TArgs, TResult>,
  ): AsyncMethod<TThis, TArgs, TResult> {
    return async function (this: TThis, ...args: TArgs) {
      const result = await write.apply(this, args);
      if (shouldEnd(result)) await OfflineCache.instance.endSession();
      return result;
    };
  };
}
