import { Temporal } from "../../../utils/time";
import { formatDay } from "../../../view-models/calendar/calendarTime";
import { LoadingRegion, Skeleton } from "../../loading";
import { AgendaItem } from "./index";
import styles from "./styles.module.css";

interface IAgendaViewFallbackProps {
  start?: string;
  days?: number;
  timeZone?: string;
}

const placeholderDays = [2, 1, 2];

export function AgendaViewFallback({
  start,
  days,
  timeZone,
}: IAgendaViewFallbackProps = {}) {
  const first = start ? Temporal.PlainDate.from(start) : null;
  const today = timeZone ? Temporal.Now.plainDateISO(timeZone) : null;
  const hasRange = Boolean(first && days && today);
  const ranges =
    first && days && today
      ? Array.from({ length: days }, (_, index) => {
          const date = first.add({ days: index });
          return {
            date: date.toString(),
            label: formatDay(date),
            isToday: date.equals(today),
            rows: 1,
          };
        })
      : placeholderDays.map((rows, index) => ({
          date: `placeholder-${index}`,
          label: null,
          isToday: false,
          rows,
        }));

  return (
    <LoadingRegion label="Loading events" ariaHidden={!hasRange}>
      <ol className={styles.days}>
        {ranges.map((day) => (
          <li className={styles.day} key={day.date}>
            <h3 className={styles.dayHeading}>
              {day.label ? (
                <>
                  {day.label}
                  {day.isToday && <span className={styles.today}>Today</span>}
                </>
              ) : (
                <Skeleton width="9rem" />
              )}
            </h3>
            <ul className={styles.items}>
              {Array.from({ length: day.rows }, (_, index) => (
                <AgendaItem key={`${day.date}-${index}`} />
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </LoadingRegion>
  );
}
