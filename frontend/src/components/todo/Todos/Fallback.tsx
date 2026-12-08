import { LoadingRegion, Skeleton } from "../../loading";
import itemStyles from "../TodoItem/styles.module.css";
import tabStyles from "../../navigation/Tabs/styles.module.css";
import styles from "./styles.module.css";

export function TodosFallback() {
  return (
    <LoadingRegion label="Loading to-dos">
      <div className={styles.toolbar}>
        <div className={tabStyles.tabs}>
          <Skeleton shape="control" width="3.75rem" />
          <Skeleton shape="control" width="5.75rem" />
        </div>
        <Skeleton shape="control" width="5.5rem" />
      </div>
      <ul className={styles.list}>
        {["60%", "45%", "70%"].map((width) => (
          <li className={itemStyles.item} key={width}>
            <div className={itemStyles.row}>
              <Skeleton width={width} />
              <div className={itemStyles.controls}>
                <Skeleton shape="control-sm" width="7rem" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}
