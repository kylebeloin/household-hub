import { getMethodValidation } from "../../utils/validation";
import { OfflineCache } from "./OfflineCache";

type AsyncMethod<TThis, TArgs extends unknown[], TResult> = (
  this: TThis,
  ...args: TArgs
) => Promise<TResult>;

interface ICachedOptions<TArgs extends unknown[]> {
  key: (...args: TArgs) => string;
  version?: number;
}

interface IOfflineUserOptions<TArgs extends unknown[], TResult> {
  signal: (...args: TArgs) => AbortSignal | undefined;
  shouldUpdate?: (result: TResult) => boolean;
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
export function cached<TArgs extends unknown[]>(
  options: ICachedOptions<TArgs>,
  offlineCache: OfflineCache = OfflineCache.instance,
) {
  return function <TThis extends object, TResult>(
    load: AsyncMethod<TThis, TArgs, TResult>,
    context: ClassMethodDecoratorContext<
      TThis,
      AsyncMethod<TThis, TArgs, TResult>
    >,
  ): AsyncMethod<TThis, TArgs, TResult> {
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
      console.warn(
        `Could not clear offline reads after ${String(context.name)}`,
        error,
      );
    });
    return result;
  };
}

/** Updates the authenticated cache scope after a successful user lookup. */
export function setsOfflineUser<TArgs extends unknown[], TResult>(
  getUserId: (result: TResult) => string | null,
  options: IOfflineUserOptions<TArgs, TResult>,
) {
  return function <TThis extends object>(
    load: AsyncMethod<TThis, TArgs, TResult>,
  ): AsyncMethod<TThis, TArgs, TResult> {
    return async function (this: TThis, ...args: TArgs) {
      const updateUser = OfflineCache.instance.beginUserLookup(
        options.signal(...args),
      );
      const result = await load.apply(this, args);
      if (!options.shouldUpdate || options.shouldUpdate(result))
        updateUser(getUserId(result));
      return result;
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
