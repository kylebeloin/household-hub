import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function KioskGroceriesFallback() {
  return (
    <LoadingRegion label="Loading groceries">
      <p className={styles.summary}>
        <Skeleton width="8rem" />
      </p>
      <ul className={styles.items}>
        {["4rem", "6rem", "5rem", "3.5rem"].map((width) => (
          <li className={styles.item} key={width}>
            <Skeleton width={width} />
          </li>
        ))}
      </ul>
      <span className={styles.addFallback}>
        <Skeleton shape="block" width="100%" height="var(--tap-target)" />
      </span>
    </LoadingRegion>
  );
}
