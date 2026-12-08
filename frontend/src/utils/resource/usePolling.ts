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
