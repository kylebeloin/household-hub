import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useSwipe, type ISwipeOptions } from "../../../utils/gestures";
import { readSpatialMotion } from "../../../utils/motion";
import styles from "./styles.module.css";

interface ISwipableProps extends ISwipeOptions {
  /** Turns swiping off, such as on wide screens, without changing the layout. */
  disabled?: boolean;
  /** Identifies what is shown, such as the first date. When it changes after a swipe, the new content slides in. */
  page: string;
  /** A view transition slides the new page in, from a snapshot of the old one taken as the swipe let go. */
  transitionPages?: boolean;
  children: ReactNode;
}

// How far, as a share of the width, pages slide out and in after a swipe. Keep in step with the calendar-step keyframes in global.css.
const slideDistance = 30;

/** Calls `onSwipeLeft` or `onSwipeRight` when `children` are swiped sideways by touch, moving them with the finger and sliding the next `page` in. Vertical scrolling is unaffected. */
export function Swipable({
  disabled,
  page,
  transitionPages = false,
  children,
  onSwipeLeft,
  onSwipeRight,
  threshold,
}: ISwipableProps) {
  const content = useRef<HTMLDivElement>(null);

  // Set by a swipe; the next `page` slides in from this side.
  const incoming = useRef<-1 | 1 | null>(null);

  // Written straight to the element so following the finger doesn't re-render the children.
  const follow = (dx: number) => {
    const element = content.current;
    if (!element) return;
    const fade = Math.min(Math.abs(dx) / element.offsetWidth, 1) / 2;
    element.style.translate = `${dx}px 0`;
    element.style.opacity = String(1 - fade);
  };

  const play = (keyframes: Keyframe[], fill?: FillMode) => {
    const element = content.current;
    if (!element) return;
    for (const running of element.getAnimations()) running.cancel();
    const { duration, easing } = readSpatialMotion(element);
    if (duration > 0) element.animate(keyframes, { duration, easing, fill });
  };

  // Starts from where the finger left the content, so clearing the inline style can't jump.
  const releaseFinger = () => {
    const element = content.current;
    const from = {
      translate: element?.style.translate || "0 0",
      opacity: element?.style.opacity || "1",
    };
    element?.style.removeProperty("translate");
    element?.style.removeProperty("opacity");
    return from;
  };

  const springBack = () =>
    play([releaseFinger(), { translate: "0 0", opacity: 1 }]);

  // The old page stays out of sight until the new one commits, which may wait for its data.
  const slideOut = (sign: -1 | 1) => {
    incoming.current = -sign as -1 | 1;
    play(
      [
        releaseFinger(),
        { translate: `${sign * slideDistance}% 0`, opacity: 0 },
      ],
      "forwards",
    );
  };

  useLayoutEffect(() => {
    const sign = incoming.current;
    if (sign === null) return;
    incoming.current = null;
    if (transitionPages) {
      // Clear the slide-out before the new snapshot; the transition brings the page in.
      for (const running of content.current?.getAnimations() ?? [])
        running.cancel();
      return;
    }
    play([
      { translate: `${sign * slideDistance}% 0`, opacity: 0 },
      { translate: "0 0", opacity: 1 },
    ]);
  }, [page, transitionPages]);

  const handlers = useSwipe({
    threshold,
    onDrag: follow,
    onRelease: springBack,
    onSwipeLeft: () => {
      slideOut(-1);
      onSwipeLeft();
    },
    onSwipeRight: () => {
      slideOut(1);
      onSwipeRight();
    },
  });

  // The same two elements either way, so toggling `disabled` keeps the children mounted.
  return (
    <div
      className={disabled ? undefined : styles.swipable}
      {...(disabled ? {} : handlers)}
    >
      <div ref={content}>{children}</div>
    </div>
  );
}
