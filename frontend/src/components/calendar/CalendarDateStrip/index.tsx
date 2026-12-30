import { classes } from "../../../utils/styles/classes";
import type { agendaWeek, ITimeGridDay } from "../../../view-models/calendar";
import { Button } from "../../actions/Button";
import { CalendarDate } from "../CalendarDate";
import styles from "./styles.module.css";

interface ICalendarDateStripProps {
  days: ReturnType<typeof agendaWeek> | ITimeGridDay[];
  label: string;
  className?: string;
  onChooseDate?: (date: string) => void;
}

export function CalendarDateStrip({
  days,
  label,
  className,
  onChooseDate,
}: ICalendarDateStripProps) {
  return (
    <nav className={classes(styles.strip, className)} aria-label={label}>
      {days.map((day) => {
        const selectable = "selected" in day;
        const label = selectable ? day.label : `Show ${day.label}`;
        return (
          <Button
            key={day.date}
            variant="plain"
            type="button"
            className={styles.day}
            aria-label={day.dots.length ? `${label}, has events` : label}
            aria-current={day.isToday ? "date" : undefined}
            aria-pressed={selectable ? day.selected : undefined}
            disabled={!onChooseDate}
            onClick={() => onChooseDate?.(day.date)}
          >
            <CalendarDate
              weekday={day.weekday}
              day={day.dayNumber}
              selected={selectable && day.selected}
              isToday={day.isToday}
              dots={day.dots}
            />
          </Button>
        );
      })}
    </nav>
  );
}
