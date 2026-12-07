import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

const days = [["70%", "55%"], ["60%"], ["50%", "65%"]];

export function AgendaViewFallback() {
  return (
    <LoadingRegion label="Loading events">
      <ol className={styles.days}>
        {days.map((titles, day) => (
          <li className={styles.day} key={day}>
            <div className={styles.dayHeading}>
              <Skeleton width="9rem" />
            </div>
            <ul className={styles.items}>
              {titles.map((title) => (
                <li className={styles.entry} key={title}>
                  <div className={styles.item}>
                    <span className={styles.swatch} />
                    <span className={styles.time}>
                      <Skeleton width="4.5rem" />
                    </span>
                    <span className={styles.body}>
                      <span className={styles.title}>
                        <Skeleton width={title} />
                      </span>
                      <span className={styles.details}>
                        <Skeleton width="40%" />
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </LoadingRegion>
  );
}
