import { useLayoutEffect, useState, type RefObject } from "react";

/**
 * The part of the dock's scrolling main area below the visible viewport.
 * Measure the scrollport, not the sticky element its inset moves.
 */
export function useKeyboardOverlap(ref: RefObject<HTMLElement | null>): number {
  const [overlap, setOverlap] = useState(0);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const main = ref.current?.closest("main");
    if (!viewport || !main) return;
    const update = () => {
      const hidden =
        main.getBoundingClientRect().bottom -
        (viewport.offsetTop + viewport.height);
      setOverlap(Math.max(0, Math.round(hidden)));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(main);
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [ref]);

  return overlap;
}
