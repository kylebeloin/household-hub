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
        <span className={styles.time}>
          <Skeleton width="85%" />
        </span>
        <span className={styles.body}>
          <span className={styles.title}>
            <Skeleton width="65%" />
          </span>
        </span>
        <span className={styles.meta}>
          <Skeleton shape="circle" width="1.75rem" />
        </span>
      </div>
    </li>
  );
}
