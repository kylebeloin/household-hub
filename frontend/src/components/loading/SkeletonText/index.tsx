import { Skeleton } from "../Skeleton";
import styles from "./styles.module.css";

interface ISkeletonTextProps {
  lines?: number;
  /** Width of the last of several lines, so the block reads as a paragraph. */
  lastLineWidth?: string;
}

/** Placeholder lines for a paragraph in the surrounding font. */
export function SkeletonText({
  lines = 1,
  lastLineWidth = "60%",
}: ISkeletonTextProps) {
  return (
    <span className={styles.text}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          width={lines > 1 && index === lines - 1 ? lastLineWidth : undefined}
        />
      ))}
    </span>
  );
}
