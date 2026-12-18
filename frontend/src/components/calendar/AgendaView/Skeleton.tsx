import { Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function AgendaItemSkeleton({
  "aria-hidden": ariaHidden,
}: {
  "aria-hidden": true;
}) {
  return (
    <li className={styles.entry} aria-hidden={ariaHidden}>
      <div className={styles.item}>
        <span className={styles.swatch} />
        <span className={styles.time}>
          <Skeleton width="4.5rem" />
        </span>
        <span className={styles.body}>
          <span className={styles.title}>
            <Skeleton width="65%" />
          </span>
          <span className={styles.details}>
            <Skeleton width="40%" />
          </span>
        </span>
      </div>
    </li>
  );
}
