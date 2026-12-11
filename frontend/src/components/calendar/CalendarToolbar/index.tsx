import type { ReactNode } from "react";
import type { CalendarView } from "../../../view-models/calendar";
import { Button } from "../../actions/Button";
import { IconButton } from "../../actions/IconButton";
import { ChevronLeftIcon, ChevronRightIcon, TodayIcon } from "../../icons";
import { Tooltip } from "../../overlays";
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
  return (
    <div className={styles.toolbar}>
      <nav className={styles.nav} aria-label="Calendar dates">
        <IconButton label={`Previous ${stepLabel}`} onClick={onPrevious}>
          <ChevronLeftIcon />
        </IconButton>
        {/* The range is also the way back to today, which saves a button. */}
        <Tooltip content="Go to today">
          {(trigger) => (
            <Button
              {...trigger}
              className={styles.label}
              variant="plain"
              type="button"
              onClick={onToday}
              disabled={isToday}
            >
              {!isToday && (
                <span className={styles.todayIcon}>
                  <TodayIcon />
                </span>
              )}
              <span className={styles.labelText} aria-live="polite">
                {label}
              </span>
            </Button>
          )}
        </Tooltip>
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
