import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function HealthStatusFallback() {
  return (
    <LoadingRegion label="Checking connection" className={styles.list}>
      {["5rem", "5.5rem"].map((label) => (
        <div className={styles.row} key={label}>
          <Skeleton width={label} />
          <Skeleton width="6.5rem" />
        </div>
      ))}
    </LoadingRegion>
  );
}
