import { useCallback, useEffect, useRef, useState, useTransition } from "react";

interface IResource<T> {
  promise: Promise<T>;
  controller: AbortController;
}

type Loader<T> = (signal: AbortSignal) => Promise<T>;

const inFlight = new WeakMap<Loader<unknown>, IResource<unknown>>();

function createResource<T>(load: Loader<T>): IResource<T> {
  const controller = new AbortController();
  const promise = load(controller.signal);
  // Aborted loads are never read; this prevents an unhandled-rejection report.
  promise.catch(() => {});
  return { promise, controller };
}

/**
 * Shares one request per loader between renders of a component that never
 * committed (Suspense throttling and StrictMode discard their state), so each
 * retry reads the same promise instead of fetching again. A mounted consumer
 * releases it on unmount, and a failed load is never reused.
 */
function acquireResource<T>(load: Loader<T>): IResource<T> {
  const existing = inFlight.get(load) as IResource<T> | undefined;
  if (existing) return existing;
  const resource = createResource(load);
  inFlight.set(load, resource);
  resource.promise.catch(() => {
    if (inFlight.get(load) === resource) inFlight.delete(load);
  });
  return resource;
}

/**
 * Holds a promise for `use()` to read under Suspense and an ErrorBoundary.
 * Refreshing swaps in a new promise inside a transition, so the previous
 * result stays on screen while the next one loads. Each refresh aborts
 * the request it replaces.
 */
export function useResource<T>(load: Loader<T>) {
  const [resource, setResource] = useState(() => acquireResource(load));
  const [isRefreshing, startTransition] = useTransition();

  // Effects never run for a discarded render, so only a mounted consumer releases the shared request.
  useEffect(() => () => void inFlight.delete(load), [load]);

  // Writes call these after an await, so they must abort the newest resource, not the one their render saw.
  const latest = useRef(resource);

  const swap = useCallback((next: IResource<T>) => {
    latest.current.controller.abort();
    latest.current = next;
    setResource(next);
  }, []);

  const refresh = useCallback(() => {
    startTransition(() => {
      const next = createResource(load);
      inFlight.set(load, next);
      swap(next);
    });
  }, [load, swap]);

  const replace = useCallback(
    (value: T) =>
      swap({
        promise: Promise.resolve(value),
        controller: new AbortController(),
      }),
    [swap],
  );

  return { promise: resource.promise, refresh, isRefreshing, replace };
}
