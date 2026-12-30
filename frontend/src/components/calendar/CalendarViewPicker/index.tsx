import { ViewTransition } from "react";
import { CalendarView, compactWeekDays } from "../../../view-models/calendar";
import { Button } from "../../actions/Button";
import styles from "./styles.module.css";

interface ICalendarViewPickerProps {
  view: CalendarView;
  /** Phones show a few days instead of a whole week. */
  compact: boolean;
  onChange: (view: CalendarView) => void;
}

export function CalendarViewPicker({
  view,
  compact,
  onChange,
}: ICalendarViewPickerProps) {
  const labels: Record<CalendarView, string> = {
    [CalendarView.Day]: "Day",
    [CalendarView.Week]: compact ? `${compactWeekDays} days` : "Week",
    [CalendarView.Month]: "Month",
    [CalendarView.Agenda]: "Agenda",
  };

  return (
    <div className={styles.segments} role="group" aria-label="View">
      {[
        CalendarView.Day,
        CalendarView.Week,
        CalendarView.Month,
        CalendarView.Agenda,
      ].map((option) => (
        <Button
          key={option}
          className={styles.segment}
          type="button"
          variant="plain"
          data-label={labels[option]}
          aria-pressed={view === option}
          onClick={() => onChange(option)}
        >
          <span className={styles.label}>
            {labels[option]}
            {view === option && (
              <ViewTransition
                name="calendar-view-indicator"
                default="none"
                share="tab-indicator"
              >
                <span className={styles.indicator} aria-hidden="true" />
              </ViewTransition>
            )}
          </span>
        </Button>
      ))}
    </div>
  );
}
