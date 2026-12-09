import { useRef, type MouseEvent, type PointerEvent } from "react";

export interface ISwipeOptions {
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  /** Minimum horizontal travel in pixels. */
  threshold?: number;
  /** Called with the sideways travel on each move once a drag is clearly horizontal. */
  onDrag?: (dx: number) => void;
  /** Called when a drag that `onDrag` followed ends without swiping. */
  onRelease?: () => void;
}

// Travel before a drag is followed, so taps and scrolls don't wobble the content.
const slop = 10;

const isSideways = (dx: number, dy: number, min: number) =>
  Math.abs(dx) >= min && Math.abs(dx) >= Math.abs(dy) * 1.5;

export function useSwipe({
  onSwipeLeft,
  onSwipeRight,
  threshold = 60,
  onDrag,
  onRelease,
}: ISwipeOptions) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const didSwipe = useRef(false);
  const isSwiping = useRef(false);

  const end = () => {
    start.current = null;
    const wasSwiping = isSwiping.current;
    isSwiping.current = false;
    return wasSwiping;
  };

  return {
    onPointerDown(event: PointerEvent) {
      // Touch and pen only; leave the screen edges to Safari's back and forward swipes.
      if (event.pointerType === "mouse") return;
      if (event.clientX < 24 || event.clientX > window.innerWidth - 24) return;
      start.current = {
        x: event.clientX,
        y: event.clientY,
        id: event.pointerId,
      };
      didSwipe.current = false;
      isSwiping.current = false;
    },
    onPointerMove(event: PointerEvent) {
      const from = start.current;
      if (!from || from.id !== event.pointerId) return;
      const dx = event.clientX - from.x;
      if (!isSwiping.current) {
        if (!isSideways(dx, event.clientY - from.y, slop)) return;
        isSwiping.current = true;
      }
      onDrag?.(dx);
    },
    onPointerUp(event: PointerEvent) {
      const from = start.current;
      if (!from || from.id !== event.pointerId) return;
      const wasSwiping = end();
      const dx = event.clientX - from.x;
      if (!isSideways(dx, event.clientY - from.y, threshold)) {
        if (wasSwiping) onRelease?.();
        return;
      }
      didSwipe.current = true;
      if (dx < 0) onSwipeLeft();
      else onSwipeRight();
    },
    // The browser cancels the pointer when it takes over, such as for a vertical scroll.
    onPointerCancel() {
      if (end()) onRelease?.();
    },
    // A swipe that ends on an event card mustn't also open it.
    onClickCapture(event: MouseEvent) {
      if (!didSwipe.current) return;
      didSwipe.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
