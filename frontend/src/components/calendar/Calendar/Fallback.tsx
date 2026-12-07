import { LoadingRegion, Skeleton } from "../../loading";
import { AgendaViewFallback } from "../AgendaView/Fallback";
import filterStyles from "../CalendarFilter/styles.module.css";
import toolbarStyles from "../CalendarToolbar/styles.module.css";
import styles from "./styles.module.css";

export function CalendarFallback() {
  return (
    <LoadingRegion label="Loading calendars">
      <div className={toolbarStyles.toolbar}>
        <div className={toolbarStyles.nav}>
          <Skeleton shape="control" width="2.25rem" />
          <span className={toolbarStyles.label}>
            <Skeleton width="9rem" />
          </span>
          <Skeleton shape="control" width="2.25rem" />
        </div>
        <div className={toolbarStyles.actions}>
          <Skeleton shape="control" width="4.25rem" />
          <Skeleton shape="control" width="8.5rem" />
        </div>
      </div>
      <fieldset className={filterStyles.filter}>
        <legend className={filterStyles.legend}>
          <Skeleton width="4rem" />
        </legend>
        <Skeleton width="7rem" />
        <Skeleton width="8.5rem" />
      </fieldset>
      <div className={styles.manageFallback}>
        <Skeleton shape="control" width="10rem" />
      </div>
      <AgendaViewFallback />
    </LoadingRegion>
  );
}
