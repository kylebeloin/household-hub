import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * How far `ref`'s element must move up to clear a phone's on-screen keyboard:
 * the part of it below the visible viewport. Apply it as an upward translate.
 */
export function useKeyboardOverlap(ref: RefObject<HTMLElement | null>): number {
  const [overlap, setOverlap] = useState(0);
  const applied = useRef(0);

  useEffect(() => {
    const viewport = window.visualViewport;
    const element = ref.current;
    if (!viewport || !element) return;
    const visible = viewport;
    const target = element;

    function update() {
      // Measured as if unshifted, so the shift doesn't feed back into itself.
      const bottom = target.getBoundingClientRect().bottom + applied.current;
      const next = Math.max(
        0,
        Math.round(bottom - (visible.offsetTop + visible.height)),
      );
      applied.current = next;
      setOverlap(next);
    }

    update();
    visible.addEventListener("resize", update);
    visible.addEventListener("scroll", update);
    return () => {
      visible.removeEventListener("resize", update);
      visible.removeEventListener("scroll", update);
    };
  }, [ref]);

  return overlap;
}
