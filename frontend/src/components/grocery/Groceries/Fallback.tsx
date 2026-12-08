import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function GroceriesFallback() {
  return (
    <LoadingRegion label="Loading grocery lists">
      <div className={styles.firstSubheading}>
        <Skeleton width="6rem" />
      </div>
      <ul className={styles.list}>
        {["50%", "35%"].map((width) => (
          <li className={styles.item} key={width}>
            <Skeleton width={width} />
          </li>
        ))}
      </ul>
      <div className={styles.subheading}>
        <Skeleton width="6rem" />
      </div>
      <div className={styles.search}>
        <Skeleton shape="control" width="100%" />
        <Skeleton shape="control" width="2.25rem" />
      </div>
    </LoadingRegion>
  );
}
