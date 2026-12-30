import { datePreviewLimit } from "../../../view-models/calendar";
import { LoadingRegion, Skeleton } from "../../loading";
import { AgendaDayFallback } from "../AgendaView/Fallback";
import styles from "./styles.module.css";

const widths = ["70%", "55%", "80%"];

export function MonthViewFallback({
  days,
  compact,
}: {
  days: number;
  compact: boolean;
}) {
  return (
    <LoadingRegion label="Loading events">
      <div className={styles.grid}>
        <div className={styles.header}>
          {Array.from({ length: 7 }, (_, day) => (
            <div className={styles.weekday} key={day}>
              <Skeleton width="1rem" />
            </div>
          ))}
        </div>
        <div className={styles.weeks}>
          {Array.from({ length: days / 7 }, (_, week) => (
            <div className={styles.row} key={week}>
              {Array.from({ length: 7 }, (_, day) => (
                <div className={styles.cell} key={day}>
                  <Skeleton shape="circle" width="1.875rem" />
                  {!compact &&
                    (week * 7 + day) % 4 === 1 &&
                    widths
                      .slice(0, ((week + day) % datePreviewLimit) + 1)
                      .map((width) => <Skeleton key={width} width={width} />)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      {compact && (
        <div className={styles.agenda}>
          <AgendaDayFallback rows={2} />
        </div>
      )}
    </LoadingRegion>
  );
}
