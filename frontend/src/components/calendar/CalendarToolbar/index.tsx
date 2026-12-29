import { useId, type ReactNode } from "react";
import type { CalendarView } from "../../../view-models/calendar";
import { Button } from "../../actions/Button";
import { IconButton } from "../../actions/IconButton";
import { ChevronLeftIcon, ChevronRightIcon, TodayIcon } from "../../icons";
import { CalendarViewPicker } from "../CalendarViewPicker";
import styles from "./styles.module.css";

interface ICalendarToolbarProps {
  label: string;
  /** One step of the previous and next buttons, such as "month". */
  stepLabel: string;
  isToday: boolean;
  /** Today's day of the month, for the day view's icon. */
  todayDay: number;
  view: CalendarView;
  /** Phones: no view buttons; `children` opens a sheet with them. */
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
  todayDay,
  view,
  compact,
  onViewChange,
  onPrevious,
  onNext,
  onToday,
  children,
}: ICalendarToolbarProps) {
  const rangeId = useId();
  const range = (
    <span id={rangeId} className={styles.labelText}>
      {label}
    </span>
  );
  return (
    <div className={styles.toolbar}>
      <nav className={styles.nav} aria-label="Calendar dates">
        <IconButton label={`Previous ${stepLabel}`} onClick={onPrevious}>
          <ChevronLeftIcon />
        </IconButton>
        <div className={styles.label} aria-live="polite">
          {isToday ? (
            range
          ) : (
            <Button
              className={styles.jump}
              variant="plain"
              type="button"
              aria-label="Jump to today"
              aria-describedby={rangeId}
              onClick={onToday}
            >
              {range}
              <span className={styles.jumpText}>
                <span className={styles.todayIcon}>
                  <TodayIcon />
                </span>
                Jump to today
              </span>
            </Button>
          )}
        </div>
        <IconButton label={`Next ${stepLabel}`} onClick={onNext}>
          <ChevronRightIcon />
        </IconButton>
      </nav>
      <div className={styles.actions}>
        {!compact && (
          <CalendarViewPicker
            view={view}
            compact={compact}
            todayDay={todayDay}
            onChange={onViewChange}
          />
        )}
        {children}
      </div>
    </div>
  );
}
