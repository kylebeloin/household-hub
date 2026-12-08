import { LoadingRegion, Skeleton } from "../../loading";
import dueStyles from "../DueChoreItem/styles.module.css";
import listStyles from "../DueChoreList/styles.module.css";
import styles from "./styles.module.css";

export function ChoresFallback() {
  return (
    <LoadingRegion label="Loading chores">
      <div className={styles.firstSubheading}>
        <Skeleton width="5rem" />
      </div>
      <ul className={listStyles.list}>
        {["45%", "60%"].map((width) => (
          <li className={dueStyles.item} key={width}>
            <div className={dueStyles.card}>
              <div className={dueStyles.body}>
                <Skeleton width={width} />
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className={styles.subheading}>
        <Skeleton width="6rem" />
      </div>
      <ul className={styles.list}>
        {["50%", "40%", "55%"].map((width) => (
          <li className={styles.item} key={width}>
            <span className={styles.text}>
              <Skeleton width={width} />
            </span>
            <Skeleton shape="control" width="5rem" />
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}
