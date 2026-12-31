import { Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function DueChoreItemFallback({ width }: { width: string }) {
  return (
    <li className={styles.item}>
      <div className={styles.card}>
        <div className={styles.body}>
          <Skeleton shape="circle" width="1.75rem" />
          <div className={styles.text}>
            <span className={styles.title}>
              <Skeleton width={width} />
            </span>
            <span className={styles.meta}>
              <Skeleton width="4rem" />
            </span>
          </div>
        </div>
        <div className={styles.actions}>
          <span className={styles.actionFallback}>
            <Skeleton width="3rem" />
          </span>
          <span className={styles.actionFallback}>
            <Skeleton width="3rem" />
          </span>
        </div>
      </div>
    </li>
  );
}
