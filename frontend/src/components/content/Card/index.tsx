import { useLayoutEffect, useRef, type HTMLAttributes } from "react";
import { readSpatialMotion } from "../../../utils/motion";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

interface ICardProps extends HTMLAttributes<HTMLElement> {
  as?: "section" | "div";
  /** Smoothly resize when content changes inside this mounted card. */
  animateHeight?: boolean;
}

export function Card({
  as: Element = "section",
  animateHeight = false,
  className,
  children,
  ...props
}: ICardProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const frame = viewport.current;
    const body = content.current;
    if (!animateHeight || !frame || !body) return;

    let height = body.getBoundingClientRect().height;
    // Hold the last measured height until ResizeObserver supplies the next one.
    frame.style.height = `${height}px`;
    let animation: Animation | undefined;
    const observer = new ResizeObserver(([entry]) => {
      const nextHeight = entry.borderBoxSize[0].blockSize;
      if (nextHeight === height) return;

      const from = frame.getBoundingClientRect().height;
      height = nextHeight;
      animation?.cancel();
      frame.style.height = `${height}px`;
      const timing = readSpatialMotion(frame);
      if (timing.duration > 0 && from !== height) {
        animation = frame.animate(
          { height: [`${from}px`, `${height}px`], overflowY: ["clip", "clip"] },
          { ...timing, fill: "backwards" },
        );
      }
    });
    observer.observe(body, { box: "border-box" });
    return () => {
      observer.disconnect();
      animation?.cancel();
      frame.style.removeProperty("height");
    };
  }, [animateHeight, Element]);

  return (
    <Element className={classes(styles.card, className)} {...props}>
      {animateHeight ? (
        <div ref={viewport}>
          <div className={styles.content} ref={content}>
            {children}
          </div>
        </div>
      ) : (
        children
      )}
    </Element>
  );
}
