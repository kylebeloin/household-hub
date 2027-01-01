import { classes } from "../../../../utils/styles/classes";
import type { ITimeGridDay } from "../../../../view-models/calendar";
import { Button } from "../../../actions/Button";
import { CalendarDate } from "../../CalendarDate";
import { CalendarDayTransition } from "../dayExpansion";
import styles from "./styles.module.css";

interface IMultiDayStripProps {
  days: ITimeGridDay[];
  label: string;
  className?: string;
  transitionDays?: boolean;
  onChooseDate?: (date: string) => void;
}

/** A column heading per day, aligned with the grid below; choosing one opens that day. */
export function MultiDayStrip({
  days,
  label,
  className,
  transitionDays,
  onChooseDate,
}: IMultiDayStripProps) {
  return (
    <nav className={classes(styles.strip, className)} aria-label={label}>
      {days.map((day) => {
        const label = onChooseDate ? `Show ${day.label}` : day.label;
        const button = (
          <Button
            key={day.date}
            variant="plain"
            type="button"
            className={styles.day}
            aria-label={day.dots.length ? `${label}, has events` : label}
            aria-current={day.isToday ? "date" : undefined}
            disabled={!onChooseDate}
            onClick={() => onChooseDate?.(day.date)}
          >
            <CalendarDate
              weekday={day.weekday}
              day={day.dayNumber}
              isToday={day.isToday}
              dots={day.dots}
              transitionDate={transitionDays ? day.date : undefined}
            />
          </Button>
        );
        return transitionDays ? (
          <CalendarDayTransition key={day.date} part="heading" date={day.date}>
            {button}
          </CalendarDayTransition>
        ) : (
          button
        );
      })}
    </nav>
  );
}
