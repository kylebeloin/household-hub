import { Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function AssigneeSelectFallback() {
  return (
    <div className={styles.field}>
      <span className={styles.label}>
        <Skeleton width="4.5rem" />
      </span>
      <Skeleton shape="control" width="10rem" />
    </div>
  );
}
