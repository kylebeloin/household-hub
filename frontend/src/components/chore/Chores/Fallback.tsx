import { Card } from "../../content/Card";
import { LoadingRegion, Skeleton } from "../../loading";
import { DueChoreItemFallback } from "../DueChoreItem/Fallback";
import listStyles from "../DueChoreList/styles.module.css";
import styles from "./styles.module.css";

export function ChoresFallback() {
  return (
    <LoadingRegion label="Loading chores">
      <div className={styles.firstSubheading}>
        <Skeleton width="5rem" />
      </div>
      <Card as="div">
        <ul className={listStyles.list}>
          {["45%", "60%"].map((width) => (
            <DueChoreItemFallback key={width} width={width} />
          ))}
        </ul>
      </Card>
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
