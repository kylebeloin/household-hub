import type { CSSProperties } from "react";
import { Temporal } from "../../../utils/time";
import { agendaWeek } from "../../../view-models/calendar";
import { LoadingRegion, Skeleton } from "../../loading";
import { CalendarDateStrip } from "../CalendarDateStrip";
import { CalendarDateStripFallback } from "../CalendarDateStrip/Fallback";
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
  timeZone,
}: {
  days: number;
  start: string;
  timeZone: string;
}) {
  return (
    <LoadingRegion label="Loading events">
      <div
        className={styles.grid}
        data-fill-height=""
        style={{ "--days": days } as CSSProperties}
      >
        {days === 1 ? (
          <CalendarDateStrip
            label="Choose day"
            days={agendaWeek(
              Temporal.PlainDate.from(start),
              Temporal.Now.plainDateISO(timeZone),
            )}
          />
        ) : (
          <CalendarDateStripFallback days={days} className={styles.headings} />
        )}
        <div className={styles.scroller}>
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
      </div>
    </LoadingRegion>
  );
}
