import { ViewTransition } from "react";
import { CalendarTransition } from "../../../view-models/calendar";
import styles from "./styles.module.css";

const dateZoom = {
  [CalendarTransition.ZoomOut]: "calendar-date-zoom",
  [CalendarTransition.ZoomIn]: "calendar-date-zoom",
  default: "none",
};

export function CalendarWeekday({ weekday }: { weekday: string }) {
  return <span className={styles.weekday}>{weekday}</span>;
}

interface ICalendarDateProps {
  day: number;
  isToday: boolean;
  selected?: boolean;
  weekday?: string;
  dots?: { key: string; color: string }[];
  /** Names the number so it moves between the timeline headings and the month grid when the view zooms. */
  transitionDate?: string;
  /** The large, unringed number that heads a single day. */
  heading?: boolean;
}

export function CalendarDate({
  day,
  isToday,
  selected = false,
  weekday,
  dots,
  transitionDate,
  heading = false,
}: ICalendarDateProps) {
  const number = (
    <span
      className={heading ? styles.headingNumber : styles.number}
      data-today={isToday}
      data-selected={selected}
    >
      {day}
    </span>
  );
  return (
    <>
      {weekday && <CalendarWeekday weekday={weekday} />}
      {transitionDate ? (
        <ViewTransition
          name={`calendar-date-${transitionDate}`}
          default="none"
          share={dateZoom}
        >
          {number}
        </ViewTransition>
      ) : (
        number
      )}
      {dots && dots.length > 0 && (
        <span className={styles.dots} aria-hidden="true">
          {dots.map(({ key, color }) => (
            <span
              className={styles.dot}
              key={key}
              style={{ backgroundColor: color }}
            />
          ))}
        </span>
      )}
    </>
  );
}
