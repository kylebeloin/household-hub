import { Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function GroceryListSummarySkeleton({
  "aria-hidden": ariaHidden,
}: {
  "aria-hidden": true;
}) {
  return (
    <span className={styles.summary} aria-hidden={ariaHidden}>
      <span className={styles.name}>
        <Skeleton width="6rem" />
      </span>
      <span className={styles.tag}>
        <Skeleton width="2rem" />
      </span>
      <span className={styles.progress}>
        <Skeleton width="2rem" />
      </span>
    </span>
  );
}
