import { CheckToggleFallback } from "../../actions/CheckToggle/Fallback";
import { LoadingRegion, Skeleton } from "../../loading";
import itemStyles from "../GroceryItem/styles.module.css";
import styles from "./styles.module.css";

export function GroceryListFallback() {
  return (
    <LoadingRegion label="Loading grocery list">
      <div className={styles.header}>
        <p className={styles.status}>
          <Skeleton width="7rem" />
        </p>
      </div>
      <div className={styles.actions}>
        <Skeleton shape="control" width="8rem" />
        <span className={styles.end}>
          <Skeleton shape="control" width="2.25rem" />
          <Skeleton shape="control" width="2.25rem" />
        </span>
      </div>
      <ul className={styles.list}>
        {["40%", "55%", "30%", "45%"].map((width) => (
          <li className={itemStyles.item} key={width}>
            <CheckToggleFallback width={width} />
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}
