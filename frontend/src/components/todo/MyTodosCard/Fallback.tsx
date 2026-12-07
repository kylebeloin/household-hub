import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function MyTodosCardFallback() {
  return (
    <LoadingRegion label="Loading your to-dos">
      <ul className={styles.list}>
        {["65%", "50%", "75%"].map((width) => (
          <li className={styles.item} key={width}>
            <Skeleton width={width} />
          </li>
        ))}
      </ul>
      <div className={styles.actions}>
        <Skeleton width="7.5rem" />
        <Skeleton shape="control" width="5.25rem" />
      </div>
    </LoadingRegion>
  );
}
