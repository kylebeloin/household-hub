import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function TodoListManagerFallback() {
  return (
    <LoadingRegion label="Loading to-do lists">
      <ul className={styles.lists}>
        {[1, 2].map((row) => (
          <li className={styles.row} key={row}>
            <Skeleton shape="control" width="8rem" />
            <Skeleton shape="control" width="6rem" />
          </li>
        ))}
      </ul>
      <Skeleton shape="control" width="6rem" />
    </LoadingRegion>
  );
}
