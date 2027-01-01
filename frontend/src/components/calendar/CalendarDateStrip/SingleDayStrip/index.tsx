import { classes } from "../../../../utils/styles/classes";
import type { ITimeGridDay } from "../../../../view-models/calendar";
import { Button } from "../../../actions/Button";
import { TodosDueLink } from "../../../todo/TodosDueLink";
import { WeatherPlaceholder } from "../../../weather/WeatherPlaceholder";
import { CalendarDate } from "../../CalendarDate";
import { CalendarDayTransition } from "../dayExpansion";
import styles from "./styles.module.css";

interface ISingleDayStripProps {
  day: ITimeGridDay;
  label: string;
  className?: string;
  transitionDays?: boolean;
}

/** One day's large date and name, with what else is due that day beside it. */
export function SingleDayStrip({
  day,
  label,
  className,
  transitionDays,
}: ISingleDayStripProps) {
  const date = (
    <Button
      variant="plain"
      type="button"
      className={styles.date}
      aria-label={day.dots.length ? `${day.label}, has events` : day.label}
      aria-current={day.isToday ? "date" : undefined}
      disabled
    >
      <span className={styles.heading}>
        <CalendarDate
          heading
          day={day.dayNumber}
          isToday={day.isToday}
          transitionDate={transitionDays ? day.date : undefined}
        />
        <span className={styles.name}>
          <span className={styles.weekday}>{day.weekday}</span>
          <span className={styles.meta}>
            <WeatherPlaceholder />
          </span>
        </span>
      </span>
    </Button>
  );
  return (
    <nav className={classes(styles.strip, className)} aria-label={label}>
      {transitionDays ? (
        <CalendarDayTransition key={day.date} part="heading" date={day.date}>
          {date}
        </CalendarDayTransition>
      ) : (
        date
      )}
      <TodosDueLink date={day.date} />
    </nav>
  );
}
