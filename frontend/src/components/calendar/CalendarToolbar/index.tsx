import { CalendarView } from "../../../view-models/calendar";
import styles from "./styles.module.css";

const viewLabels: Record<CalendarView, string> = {
  [CalendarView.Agenda]: "Agenda",
  [CalendarView.Day]: "Day",
  [CalendarView.Week]: "Week",
  [CalendarView.Month]: "Month",
};

interface ICalendarToolbarProps {
  label: string;
  /** One step of the previous and next buttons, such as "month". */
  stepLabel: string;
  isToday: boolean;
  view: CalendarView;
  onViewChange: (view: CalendarView) => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onCreate: () => void;
  createDisabled: boolean;
}

export function CalendarToolbar({
  label,
  stepLabel,
  isToday,
  view,
  onViewChange,
  onPrevious,
  onNext,
  onToday,
  onCreate,
  createDisabled,
}: ICalendarToolbarProps) {
  return (
    <div className={styles.toolbar}>
      <nav className={styles.nav} aria-label="Calendar dates">
        <button
          className={styles.button}
          type="button"
          onClick={onPrevious}
          aria-label={`Previous ${stepLabel}`}
        >
          ‹
        </button>
        <button
          className={styles.button}
          type="button"
          onClick={onToday}
          disabled={isToday}
        >
          Today
        </button>
        <button
          className={styles.button}
          type="button"
          onClick={onNext}
          aria-label={`Next ${stepLabel}`}
        >
          ›
        </button>
      </nav>
      <p className={styles.label} aria-live="polite">
        {label}
      </p>
      <div className={styles.views} role="group" aria-label="View">
        {Object.values(CalendarView).map((option) => (
          <button
            className={styles.view}
            type="button"
            key={option}
            aria-pressed={view === option}
            onClick={() => onViewChange(option)}
          >
            {viewLabels[option]}
          </button>
        ))}
      </div>
      <button
        className={styles.primary}
        type="button"
        onClick={onCreate}
        disabled={createDisabled}
      >
        New event
      </button>
    </div>
  );
}
