import { useEffect, useEffectEvent } from "react";

/** How often a page reloads shared data, which keeps it current without a refresh button. */
export const pageRefreshMs = 60_000;

/**
 * Calls `refresh` every `intervalMs` while the page is visible, and at once
 * when it becomes visible again, such as when a tablet wakes. Does nothing
 * without an interval.
 */
export function usePolling(
  refresh: () => void,
  intervalMs: number | undefined,
) {
  const onTick = useEffectEvent(refresh);

  useEffect(() => {
    if (!intervalMs) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      clearInterval(timer);
      timer = setInterval(onTick, intervalMs);
    };
    const onVisibility = () => {
      if (document.hidden) return clearInterval(timer);
      onTick();
      start();
    };
    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [intervalMs]);
}

/** Revalidates after a tab has been hidden long enough to make its data stale. */
export function useRefreshOnVisible(refresh: () => void, minHiddenMs = 30_000) {
  const onVisible = useEffectEvent(refresh);

  useEffect(() => {
    let hiddenAt = document.hidden ? Date.now() : null;
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt ??= Date.now();
        return;
      }
      if (hiddenAt === null) return;
      const hiddenFor = Date.now() - hiddenAt;
      hiddenAt = null;
      if (hiddenFor >= minHiddenMs) onVisible();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [minHiddenMs]);
}
