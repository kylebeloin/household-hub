import { monthCellLimit } from "../../../view-models/calendar";
import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

const widths = ["70%", "55%", "80%"];

/** Six empty weeks with a few placeholder chips, the size of the real grid. */
export function MonthViewFallback() {
  return (
    <LoadingRegion label="Loading events">
      <div className={styles.grid}>
        <div className={styles.row}>
          {Array.from({ length: 7 }, (_, day) => (
            <div className={styles.weekday} key={day}>
              <Skeleton width="2rem" />
            </div>
          ))}
        </div>
        {Array.from({ length: 6 }, (_, week) => (
          <div className={styles.row} key={week}>
            {Array.from({ length: 7 }, (_, day) => (
              <div className={styles.cell} key={day}>
                <Skeleton width="1.25rem" />
                {(week * 7 + day) % 4 === 1 &&
                  widths
                    .slice(0, ((week + day) % monthCellLimit) + 1)
                    .map((width) => <Skeleton key={width} width={width} />)}
              </div>
            ))}
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
