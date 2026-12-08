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
          <div className={styles.focus}>
            <Skeleton width="4rem" />
            <Skeleton width="70%" />
          </div>
          <ul className={styles.list}>
            {["55%", "60%"].map((width) => (
              <li className={styles.row} key={width}>
                <span className={styles.rowText}>
                  <Skeleton width="3.5rem" />
                  <Skeleton width={width} />
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <Skeleton width="6rem" />
          </div>
          <ul className={styles.days}>
            {["50%", "65%", "45%", "60%"].map((width) => (
              <li className={styles.day} key={width}>
                <Skeleton width="5rem" />
                <div className={styles.row}>
                  <span className={styles.rowText}>
                    <Skeleton width="3.5rem" />
                    <Skeleton width={width} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </LoadingRegion>
  );
}
