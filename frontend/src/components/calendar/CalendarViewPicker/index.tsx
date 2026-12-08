import { CalendarView, compactWeekDays } from "../../../view-models/calendar";
import styles from "./styles.module.css";

const viewLabels: Record<CalendarView, string> = {
  [CalendarView.Agenda]: "Agenda",
  [CalendarView.Day]: "Day",
  [CalendarView.Week]: "Week",
  [CalendarView.Month]: "Month",
};

interface ICalendarViewPickerProps {
  view: CalendarView;
  /** Phones show a few days instead of a whole week. */
  compact: boolean;
  onChange: (view: CalendarView) => void;
}

/** Agenda, day, week or month, as one row of toggle buttons. */
export function CalendarViewPicker({
  view,
  compact,
  onChange,
}: ICalendarViewPickerProps) {
  return (
    <div className={styles.views} role="group" aria-label="View">
      {Object.values(CalendarView).map((option) => (
        <button
          className={styles.view}
          type="button"
          key={option}
          aria-pressed={view === option}
          onClick={() => onChange(option)}
        >
          {option === CalendarView.Week && compact
            ? `${compactWeekDays} days`
            : viewLabels[option]}
        </button>
      ))}
    </div>
  );
}
