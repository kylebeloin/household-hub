import { useCallback, useSyncExternalStore } from "react";

/** Phones, and small touch tablets: overlays become bottom sheets and dense grids simplify. */
export const compactQuery =
  "(max-width: 40rem), (pointer: coarse) and (max-width: 48rem)";

/** A pointer that can hover; touch screens have none, so hover-only UI must not be essential. */
export const hoverQuery = "(hover: hover) and (pointer: fine)";

/** Whether `query` matches now; re-renders when that changes. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
