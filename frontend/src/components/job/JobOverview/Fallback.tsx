import { LoadingRegion, Skeleton } from "../../loading";
import rowStyles from "../JobRow/styles.module.css";
import styles from "./styles.module.css";

export function JobOverviewFallback() {
  return (
    <LoadingRegion label="Loading jobs" className={styles.overview}>
      <div className={styles.counts}>
        {[1, 2, 3, 4].map((key) => (
          <div className={styles.count} key={key}>
            <Skeleton width="4rem" />
            <Skeleton width="2rem" />
          </div>
        ))}
      </div>
      <div className={styles.list}>
        {[1, 2, 3].map((key) => (
          <div className={rowStyles.row} key={key}>
            <Skeleton width="9rem" />
            <Skeleton width="14rem" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
