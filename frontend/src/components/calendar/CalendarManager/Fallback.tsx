import { LoadingRegion, Skeleton } from "../../loading";
import itemStyles from "../CalendarSettingsItem/styles.module.css";
import styles from "./styles.module.css";

export function CalendarManagerFallback() {
  return (
    <LoadingRegion label="Loading calendars" className={styles.list}>
      {[1, 2].map((key) => (
        <div className={itemStyles.item} key={key}>
          <Skeleton width="10rem" />
          <Skeleton shape="control" />
        </div>
      ))}
    </LoadingRegion>
  );
}
