import { useEffect, useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

/**
 * The page in full screen, hiding the browser's bars. Entering needs a tap or
 * click, so call `enter` from an event handler. Leaves full screen on unmount.
 */
export function useFullscreen() {
  const active = useSyncExternalStore(
    subscribe,
    () => document.fullscreenElement !== null,
    () => false,
  );

  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen();
    },
    [],
  );

  return {
    available: typeof document !== "undefined" && document.fullscreenEnabled,
    active,
    // Rejects when the browser refuses; the page just stays as it is.
    enter: () => document.documentElement.requestFullscreen().catch(() => {}),
    exit: () => document.exitFullscreen().catch(() => {}),
  };
}
