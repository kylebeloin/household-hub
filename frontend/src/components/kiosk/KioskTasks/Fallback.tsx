import { Skeleton } from "../../loading";
import { CheckListFallback } from "../../today/CheckList/Fallback";
import styles from "./styles.module.css";

export function KioskTasksFallback() {
  return (
    <div className={styles.fallback}>
      <div aria-hidden="true">
        <Skeleton width="5em" />
      </div>
      <CheckListFallback label="Loading tasks" />
    </div>
  );
}
