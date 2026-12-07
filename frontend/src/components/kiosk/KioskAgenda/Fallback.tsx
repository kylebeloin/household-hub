import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function KioskAgendaFallback() {
  return (
    <LoadingRegion label="Loading events">
      <div className={styles.columns}>
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <Skeleton width="5rem" />
          </div>
          <ul className={styles.list}>
            {["70%", "55%", "60%"].map((width) => (
              <li className={styles.event} key={width}>
                <Skeleton width="6rem" />
                <Skeleton width={width} />
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <Skeleton width="8rem" />
          </div>
          <ul className={styles.list}>
            {["50%", "65%", "45%", "60%"].map((width) => (
              <li className={styles.day} key={width}>
                <Skeleton width="7rem" />
                <Skeleton width={width} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </LoadingRegion>
  );
}
