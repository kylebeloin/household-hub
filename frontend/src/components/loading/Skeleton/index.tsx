import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

export type SkeletonShape =
  "text" | "control" | "control-sm" | "circle" | "block";

const shapeClass: Record<SkeletonShape, string> = {
  text: styles.text,
  control: styles.control,
  "control-sm": styles.controlSm,
  circle: styles.circle,
  block: styles.block,
};

interface ISkeletonProps {
  /**
   * `text` is one line of the surrounding font; `control` and `control-sm`
   * are as tall as a button or input with that padding; `circle` and `block`
   * are sized by `width` (and `height` for a block).
   */
  shape?: SkeletonShape;
  /** A CSS length; text and blocks fill the line by default. */
  width?: string;
  height?: string;
}

/** A shimmering placeholder that takes the space of the content it stands in for. */
export function Skeleton({ shape = "text", width, height }: ISkeletonProps) {
  return (
    <span
      className={classes(styles.skeleton, shapeClass[shape])}
      style={{ width, height }}
    >
      {/* A no-break space gives the placeholder the line height of real text. */}
      {"\u00a0"}
    </span>
  );
}
