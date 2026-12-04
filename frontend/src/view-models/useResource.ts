import { useCallback, useState, useTransition } from "react";

interface IResource<T> {
  promise: Promise<T>;
  controller: AbortController;
}

function createResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
): IResource<T> {
  const controller = new AbortController();
  const promise = load(controller.signal);
  // Aborted loads are never read; this prevents an unhandled-rejection report.
  promise.catch(() => {});
  return { promise, controller };
}

/**
 * Holds a promise for `use()` to read under Suspense and an ErrorBoundary.
 * Refreshing swaps in a new promise inside a transition, so the previous
 * result stays on screen while the next one loads. Each refresh aborts
 * the request it replaces.
 */
export function useResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [resource, setResource] = useState(() => createResource(load));
  const [isRefreshing, startTransition] = useTransition();

  const refresh = useCallback(() => {
    resource.controller.abort();
    startTransition(() => setResource(createResource(load)));
  }, [load, resource]);

  const replace = useCallback((value: T) => {
    resource.controller.abort();
    setResource({ promise: Promise.resolve(value), controller: new AbortController() });
  }, [resource]);

  return { promise: resource.promise, refresh, isRefreshing, replace };
}
