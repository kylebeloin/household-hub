import type { ReactNode } from "react";
import { CalendarView, compactWeekDays } from "../../../view-models/calendar";
import {
  AgendaViewIcon,
  DayViewIcon,
  MonthViewIcon,
  ThreeDayViewIcon,
  WeekViewIcon,
} from "../../icons";
import { Button } from "../../actions/Button";
import { Tooltip } from "../../overlays";
import styles from "./styles.module.css";

interface ICalendarViewPickerProps {
  view: CalendarView;
  /** Phones show a few days instead of a whole week. */
  compact: boolean;
  /** Today's day of the month, drawn on the day view's icon. */
  todayDay: number;
  segmented?: boolean;
  onChange: (view: CalendarView) => void;
}

export function calendarViewOptions(compact: boolean, todayDay: number) {
  const options: Record<CalendarView, { label: string; icon: ReactNode }> = {
    [CalendarView.Agenda]: { label: "Agenda", icon: <AgendaViewIcon /> },
    [CalendarView.Day]: { label: "Day", icon: <DayViewIcon day={todayDay} /> },
    [CalendarView.Week]: compact
      ? { label: `${compactWeekDays} days`, icon: <ThreeDayViewIcon /> }
      : { label: "Week", icon: <WeekViewIcon /> },
    [CalendarView.Month]: { label: "Month", icon: <MonthViewIcon /> },
  };
  return options;
}

export function CalendarViewPicker({
  view,
  compact,
  todayDay,
  segmented,
  onChange,
}: ICalendarViewPickerProps) {
  const options = calendarViewOptions(compact, todayDay);

  if (segmented) {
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
            aria-pressed={view === option}
            onClick={() => onChange(option)}
          >
            {options[option].label}
          </Button>
        ))}
      </div>
    );
  }

  return (
    <div className={styles.views} role="group" aria-label="View">
      {Object.values(CalendarView).map((option) => (
        <Tooltip key={option} content={options[option].label}>
          {(trigger) => (
            <Button
              {...trigger}
              className={styles.view}
              type="button"
              aria-label={options[option].label}
              aria-pressed={view === option}
              onClick={() => onChange(option)}
            >
              <span className={styles.icon}>{options[option].icon}</span>
            </Button>
          )}
        </Tooltip>
      ))}
    </div>
  );
}
