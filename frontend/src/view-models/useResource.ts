import { useCallback, useRef, useState, useTransition } from "react";

/**
 * Holds a promise for `use()` to read under Suspense and an ErrorBoundary.
 * Refreshing swaps in a new promise inside a transition, so the previous
 * result stays on screen while the next one loads. Each new load aborts
 * the one before it.
 */
export function useResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const controller = useRef<AbortController>(null);

  const start = useCallback(() => {
    controller.current = new AbortController();
    const promise = load(controller.current.signal);
    // Aborted loads are never read; this prevents an unhandled-rejection report.
    promise.catch(() => {});
    return promise;
  }, [load]);

  // StrictMode double-invokes this initializer and may keep either result,
  // so it must not abort anything.
  const [promise, setPromise] = useState(start);
  const [isRefreshing, startTransition] = useTransition();

  const refresh = useCallback(() => {
    controller.current?.abort();
    startTransition(() => setPromise(start()));
  }, [start]);

  return { promise, refresh, isRefreshing };
}
