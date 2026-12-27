import { useCallback, useEffect, useRef, useState, useTransition } from "react";

interface IResource<T> {
  promise: Promise<T>;
  controller: AbortController;
}

type Loader<T> = (signal: AbortSignal) => Promise<T>;

export interface IResourceOptions {
  /** Called when a reload fails and the previous result stays on screen. */
  onRefreshError?: (error: unknown) => void;
  /** Called when a refresh fails but the previous result remains usable. */
  onFallback?: (error: unknown) => void;
}

const inFlight = new WeakMap<Loader<unknown>, IResource<unknown>>();
// One resource object per loaded result, so every render that starts from it reads the same object.
const lastLoaded = new WeakMap<Loader<unknown>, IResource<unknown>>();
const fulfilled = new WeakSet<Promise<unknown>>();
const fromLastLoaded = new WeakSet<IResource<unknown>>();

function remember<T>(load: Loader<T>, promise: Promise<T>) {
  const resource = { promise, controller: new AbortController() };
  fromLastLoaded.add(resource);
  lastLoaded.set(load, resource);
}

// React's `use()` reads `status` and `value` set this way without suspending.
function markFulfilled<T>(promise: Promise<T>, value: T) {
  Object.assign(promise, { status: "fulfilled", value });
  fulfilled.add(promise);
}

/**
 * Starts a load. With a `fallback` (the previous, loaded result), a failed
 * load resolves to it instead of rejecting, so the screen keeps its data.
 */
function createResource<T>(
  load: Loader<T>,
  fallback?: Promise<T>,
  onFallback?: (error: unknown) => void,
): IResource<T> {
  const controller = new AbortController();
  const request = load(controller.signal);
  const promise = fallback
    ? request.catch((error: unknown) => {
        if (controller.signal.aborted) throw error;
        onFallback?.(error);
        return fallback;
      })
    : request;
  // Aborted loads are never read; this prevents an unhandled-rejection report.
  promise.catch(() => {});
  promise.then(
    (value) => {
      markFulfilled(promise, value);
      if (!controller.signal.aborted) remember(load, promise);
    },
    () => {},
  );
  return { promise, controller };
}

/**
 * Shares one request per loader between renders of a component that never
 * committed (Suspense throttling and StrictMode discard their state), so each
 * retry reads the same promise instead of fetching again. That includes a
 * failure: React retries an uncommitted render after a rejection, and a new
 * request there would suspend again instead of reaching the ErrorBoundary,
 * looping while offline. A mounted consumer releases it on unmount or a new
 * loader, and `refresh` replaces it.
 */
function acquireResource<T>(load: Loader<T>): IResource<T> {
  const existing = inFlight.get(load) as IResource<T> | undefined;
  if (existing) return existing;
  const resource = createResource(load);
  inFlight.set(load, resource);
  return resource;
}

/** The loader's last result when there is one, reloaded once mounted; otherwise a new load. */
function initialResource<T>(load: Loader<T>): IResource<T> {
  return (
    (lastLoaded.get(load) as IResource<T> | undefined) ?? acquireResource(load)
  );
}

/**
 * Holds a promise for `use()` to read under Suspense and an ErrorBoundary.
 * Refreshing swaps in a new promise inside a transition, so the previous
 * result stays on screen while the next one loads, and stays if it fails.
 * Each refresh aborts the request it replaces. A new `load` (such as a new
 * date range) replaces the promise without a remount, so a transition can
 * keep the old result too. A remount, such as returning to a tab, shows the
 * loader's last result at once and reloads it, instead of a skeleton.
 */
export function useResource<T>(load: Loader<T>, options?: IResourceOptions) {
  const [current, setCurrent] = useState(() => ({
    load,
    resource: initialResource(load),
  }));
  let { resource } = current;
  if (current.load !== load) {
    resource = initialResource(load);
    setCurrent({ load, resource });
  }
  const [isRefreshing, startTransition] = useTransition();

  // Effects never run for a discarded render, so only a mounted consumer releases the shared request.
  useEffect(() => () => void inFlight.delete(load), [load]);

  // Writes call these after an await, so they must abort the newest resource, not the one their render saw.
  const latest = useRef(resource);
  useEffect(() => {
    latest.current = resource;
  }, [resource]);

  const onRefreshError = useRef(options?.onRefreshError);
  const onFallback = useRef(options?.onFallback);
  useEffect(() => {
    onRefreshError.current = options?.onRefreshError;
    onFallback.current = options?.onFallback;
  });

  const swap = useCallback((next: IResource<T>) => {
    latest.current.controller.abort();
    latest.current = next;
    setCurrent((previous) => ({ load: previous.load, resource: next }));
  }, []);

  const refresh = useCallback(() => {
    startTransition(() => {
      const shown = latest.current.promise;
      // Only a loaded result is kept; a failure or first load must still reach the ErrorBoundary.
      const next = createResource(
        load,
        fulfilled.has(shown) ? shown : undefined,
        (error) => {
          onFallback.current?.(error);
          onRefreshError.current?.(error);
        },
      );
      inFlight.set(load, next);
      swap(next);
    });
  }, [load, swap]);

  // A result shown from the cache reloads once per mounted consumer.
  const revalidated = useRef<IResource<T> | null>(null);
  useEffect(() => {
    if (!fromLastLoaded.has(resource) || revalidated.current === resource)
      return;
    revalidated.current = resource;
    refresh();
  }, [resource, refresh]);

  const replace = useCallback(
    (value: T) => {
      const promise = Promise.resolve(value);
      markFulfilled(promise, value);
      remember(load, promise);
      swap({ promise, controller: new AbortController() });
    },
    [load, swap],
  );

  return { promise: resource.promise, refresh, isRefreshing, replace };
}
