import type { ReactNode } from "react";
import type { CalendarView } from "../../../view-models/calendar";
import { Button } from "../../actions/Button";
import { IconButton } from "../../actions/IconButton";
import { ChevronLeftIcon, ChevronRightIcon, ListIcon } from "../../icons";
import { PageToolbar } from "../../navigation/PageTitle";
import { CalendarViewPicker } from "../CalendarViewPicker";
import styles from "./styles.module.css";

interface ICalendarToolbarProps {
  label: string;
  month: string;
  year: string | null;
  /** One step of the previous and next buttons, such as "month". */
  stepLabel: string;
  isToday: boolean;
  view: CalendarView;
  /** Whether the view's events show as a list. */
  list: boolean;
  /** Phones show three days in place of a week. */
  compact: boolean;
  onViewChange: (view: CalendarView) => void;
  onListToggle: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  /** Extra controls at the end of the toolbar. */
  children?: ReactNode;
}

export function CalendarToolbar({
  label,
  month,
  year,
  stepLabel,
  isToday,
  view,
  list,
  compact,
  onPrevious,
  onNext,
  onToday,
  onViewChange,
  onListToggle,
  children,
}: ICalendarToolbarProps) {
  return (
    <PageToolbar>
      <div className={styles.header}>
        <div className={styles.month}>
          {month} {year && <span className={styles.year}>{year}</span>}
        </div>
        <Button
          className={styles.today}
          variant="plain"
          type="button"
          disabled={isToday}
          onClick={onToday}
        >
          Today
        </Button>
        {children}
        <div className={styles.picker}>
          <div className={styles.views}>
            <CalendarViewPicker
              view={view}
              compact={compact}
              onChange={onViewChange}
            />
            <span className={styles.divider} aria-hidden="true" />
            <IconButton
              className={styles.listToggle}
              variant="quiet"
              label="Show as list"
              aria-pressed={list}
              onClick={onListToggle}
            >
              <ListIcon />
            </IconButton>
          </div>
          <nav aria-label="Calendar dates" className={styles.dates}>
            <span className={styles.range} aria-live="polite">
              {label}
            </span>
            <IconButton
              variant="quiet"
              label={`Previous ${stepLabel}`}
              onClick={onPrevious}
            >
              <ChevronLeftIcon />
            </IconButton>
            <IconButton
              variant="quiet"
              label={`Next ${stepLabel}`}
              onClick={onNext}
            >
              <ChevronRightIcon />
            </IconButton>
          </nav>
        </div>
      </div>
    </PageToolbar>
  );
}
