import type { ReactNode } from "react";
import {
  CalendarView,
  compactWeekDays,
  parseView,
} from "../../../view-models/calendar";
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
  /** Phones: a view menu instead of buttons, on a second row. */
  compact: boolean;
  onViewChange: (view: CalendarView) => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  /** Extra controls at the end of the toolbar. */
  children?: ReactNode;
}

export function CalendarToolbar({
  label,
  stepLabel,
  isToday,
  view,
  compact,
  onViewChange,
  onPrevious,
  onNext,
  onToday,
  children,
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
        <p className={styles.label} aria-live="polite">
          {label}
        </p>
        <button
          className={styles.button}
          type="button"
          onClick={onNext}
          aria-label={`Next ${stepLabel}`}
        >
          ›
        </button>
      </nav>
      <div className={styles.actions}>
        <button
          className={styles.button}
          type="button"
          onClick={onToday}
          disabled={isToday}
        >
          Today
        </button>
        {compact ? (
          <select
            className={styles.select}
            aria-label="View"
            value={view}
            onChange={(event) => onViewChange(parseView(event.target.value))}
          >
            {Object.values(CalendarView).map((option) => (
              <option key={option} value={option}>
                {option === CalendarView.Week
                  ? `${compactWeekDays} days`
                  : viewLabels[option]}
              </option>
            ))}
          </select>
        ) : (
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
        )}
        {children}
      </div>
    </div>
  );
}
