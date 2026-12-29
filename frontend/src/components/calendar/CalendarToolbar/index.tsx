import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTheme } from "../../../contexts/theme";
import type { CalendarView } from "../../../view-models/calendar";
import { Button } from "../../actions/Button";
import { IconButton } from "../../actions/IconButton";
import { ChevronLeftIcon, ChevronRightIcon, TodayIcon } from "../../icons";
import { PageToolbar } from "../../navigation/PageTitle";
import { CalendarViewPicker, calendarViewOptions } from "../CalendarViewPicker";
import styles from "./styles.module.css";

interface ICalendarToolbarProps {
  label: string;
  month: string;
  year: string;
  /** One step of the previous and next buttons, such as "month". */
  stepLabel: string;
  isToday: boolean;
  /** Today's day of the month, for the day view's icon. */
  todayDay: number;
  view: CalendarView;
  /** Phones show three days in place of a week. */
  compact: boolean;
  onViewChange: (view: CalendarView) => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  /** Extra controls at the end of the toolbar. */
  children?: ReactNode;
}

function AuroraToolbar({
  month,
  year,
  label,
  stepLabel,
  isToday,
  view,
  compact,
  todayDay,
  onPrevious,
  onNext,
  onToday,
  onViewChange,
  children,
}: ICalendarToolbarProps) {
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const expanded = trigger !== null;
  const pickerId = useId();
  const picker = useRef<HTMLDivElement>(null);
  const current = calendarViewOptions(compact, todayDay)[view];

  useEffect(() => {
    if (!trigger) return;
    function dismiss(event: MouseEvent) {
      if (
        event.target instanceof Node &&
        !trigger?.contains(event.target) &&
        !picker.current?.contains(event.target)
      ) {
        setTrigger(null);
      }
    }
    // Collapsing on pointerdown would move the tapped row before it receives the click.
    document.addEventListener("click", dismiss, true);
    return () => document.removeEventListener("click", dismiss, true);
  }, [trigger]);

  function closePicker() {
    setTrigger(null);
    trigger?.focus();
  }

  return (
    <PageToolbar>
      <div
        className={styles.header}
        onKeyDown={(event) => {
          if (expanded && event.key === "Escape") closePicker();
        }}
        onBlur={(event) => {
          if (
            event.relatedTarget?.matches(":focus-visible") &&
            !event.currentTarget.contains(event.relatedTarget)
          )
            setTrigger(null);
        }}
      >
        <div className={styles.month} aria-live="polite">
          {month} <span className={styles.year}>{year}</span>
        </div>
        <IconButton
          variant="quiet"
          label={`${current.label}, change view`}
          aria-expanded={expanded}
          aria-controls={pickerId}
          onClick={(event) => setTrigger(expanded ? null : event.currentTarget)}
        >
          {current.icon}
        </IconButton>
        {children}
        <div
          ref={picker}
          id={pickerId}
          className={styles.picker}
          hidden={!expanded}
        >
          <CalendarViewPicker
            view={view}
            compact={compact}
            todayDay={todayDay}
            segmented
            onChange={(next) => {
              closePicker();
              onViewChange(next);
            }}
          />
          <nav aria-label="Calendar dates" className={styles.dates}>
            <IconButton
              variant="quiet"
              label={`Previous ${stepLabel}`}
              onClick={onPrevious}
            >
              <ChevronLeftIcon />
            </IconButton>
            <span aria-live="polite">{label}</span>
            <IconButton
              variant="quiet"
              label={`Next ${stepLabel}`}
              onClick={onNext}
            >
              <ChevronRightIcon />
            </IconButton>
          </nav>
        </div>
        {!isToday && (
          <Button
            className={styles.today}
            variant="plain"
            type="button"
            onClick={onToday}
          >
            Jump to today
          </Button>
        )}
      </div>
    </PageToolbar>
  );
}

export function CalendarToolbar(props: ICalendarToolbarProps) {
  const { family } = useTheme();
  const rangeId = useId();
  if (family === "aurora") return <AuroraToolbar {...props} />;
  const {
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
  } = props;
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
