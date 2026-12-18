import { LoadingRegion } from "../../loading";
import { CalendarSettingsItem } from "../CalendarSettingsItem";
import styles from "./styles.module.css";

export function CalendarManagerFallback() {
  return (
    <LoadingRegion label="Loading calendars">
      <ul className={styles.list}>
        {[1, 2].map((key) => (
          <CalendarSettingsItem key={key} />
        ))}
      </ul>
    </LoadingRegion>
  );
}
