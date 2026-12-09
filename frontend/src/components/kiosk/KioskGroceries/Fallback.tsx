import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function KioskGroceriesFallback() {
  return (
    <LoadingRegion label="Loading groceries" className={styles.summary}>
      <div className={styles.control}>
        Groceries
        <Skeleton width="3rem" />
      </div>
      <Skeleton shape="block" width="2.25rem" height="2.25rem" />
    </LoadingRegion>
  );
}
