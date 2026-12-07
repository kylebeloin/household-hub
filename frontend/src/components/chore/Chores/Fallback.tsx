import { LoadingRegion, Skeleton } from "../../loading";
import dueStyles from "../DueChoreItem/styles.module.css";
import listStyles from "../DueChoreList/styles.module.css";
import styles from "./styles.module.css";

export function ChoresFallback() {
  return (
    <LoadingRegion label="Loading chores">
      <div className={styles.toolbar}>
        <div className={styles.subheading}>
          <Skeleton width="5rem" />
        </div>
        <Skeleton shape="control" width="5.25rem" />
      </div>
      <ul className={listStyles.list}>
        {["45%", "60%"].map((width) => (
          <li className={dueStyles.item} key={width}>
            <Skeleton width={width} />
            <Skeleton shape="control-sm" width="7rem" />
          </li>
        ))}
      </ul>
      <div className={styles.toolbar}>
        <div className={styles.subheading}>
          <Skeleton width="6rem" />
        </div>
        <Skeleton shape="control" width="6.5rem" />
      </div>
      <ul className={styles.list}>
        {["50%", "40%", "55%"].map((width) => (
          <li className={styles.item} key={width}>
            <Skeleton width={width} />
            <Skeleton shape="control" width="8rem" />
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}
