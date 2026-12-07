import { useLayoutEffect, useState, type RefObject } from "react";
import {
  placeOverlay,
  type IOverlayPlacement,
  type IOverlayRect,
  type OverlaySide,
} from "./placeOverlay";

/** Where an anchored overlay points: an element, or a fixed box such as a tapped point. */
export type OverlayAnchor = Element | IOverlayRect;

function rectOf(anchor: OverlayAnchor): IOverlayRect {
  return anchor instanceof Element ? anchor.getBoundingClientRect() : anchor;
}

/**
 * Keeps `panel` placed beside `anchor` while `open`, following scrolls and
 * resizes. Pass `sides` as a module constant. Returns `null` until measured.
 */
export function useOverlayPlacement(
  panel: RefObject<HTMLElement | null>,
  anchor: OverlayAnchor | null,
  open: boolean,
  sides?: OverlaySide[],
): IOverlayPlacement | null {
  const [placement, setPlacement] = useState<IOverlayPlacement | null>(null);

  useLayoutEffect(() => {
    const element = panel.current;
    if (!open || !anchor || !element) return;
    const update = () =>
      setPlacement(
        placeOverlay(
          rectOf(anchor),
          { width: element.offsetWidth, height: element.offsetHeight },
          { width: window.innerWidth, height: window.innerHeight },
          sides ? { sides } : undefined,
        ),
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener("resize", update);
    // Capture so scrolling any container, like the time grid, moves the panel too.
    window.addEventListener("scroll", update, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [panel, anchor, open, sides]);

  return open ? placement : null;
}
