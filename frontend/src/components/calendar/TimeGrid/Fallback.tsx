import type { CSSProperties } from "react";
import { useTheme } from "../../../contexts/theme";
import { Temporal } from "../../../utils/time";
import { agendaWeek } from "../../../view-models/calendar";
import { LoadingRegion, Skeleton } from "../../loading";
import { AgendaWeek } from "../AgendaView";
import styles from "./styles.module.css";

const blocks = [
  { top: "29%", height: "6%" },
  { top: "40%", height: "10%" },
  { top: "55%", height: "4%" },
];

/** The time grid's frame with a few placeholder blocks. */
export function TimeGridFallback({
  days,
  start,
  isToday,
}: {
  days: number;
  start: string;
  isToday: boolean;
}) {
  const aurora = useTheme().family === "aurora";
  const week = aurora && days === 1;
  return (
    <LoadingRegion label="Loading events">
      {week && (
        <AgendaWeek
          label="Choose day"
          week={agendaWeek(Temporal.PlainDate.from(start))}
        />
      )}
      <div
        className={styles.scroller}
        data-single={days === 1}
        data-away={!isToday}
        style={{ "--days": days } as CSSProperties}
      >
        {!week && (
          <div className={styles.sticky}>
            <div className={styles.row}>
              <span className={styles.gutter} />
              {Array.from({ length: days }, (_, day) => (
                <div className={styles.dayHead} key={day}>
                  <span className={styles.dayButton}>
                    <Skeleton width="1.75rem" />
                    <Skeleton width="1.25rem" />
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className={styles.body}>
          <span className={styles.hours} />
          {Array.from({ length: days }, (_, day) => (
            <div className={styles.column} key={day}>
              {day % 2 === 0 &&
                blocks.slice(0, (day % 3) + 1).map((block) => (
                  <span
                    className={styles.placeholder}
                    key={block.top}
                    style={block}
                  >
                    <Skeleton shape="block" width="100%" height="100%" />
                  </span>
                ))}
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}
