import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function KioskTodosFallback() {
  return (
    <LoadingRegion label="Loading to-dos">
      <ul className={styles.list}>
        {["70%", "55%", "65%"].map((width) => (
          <li className={styles.item} key={width}>
            <Skeleton width={width} />
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}
