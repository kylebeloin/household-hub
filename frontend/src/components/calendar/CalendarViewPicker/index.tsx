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
  onChange: (view: CalendarView) => void;
}

/** Agenda, day, week or month, as a row of icon toggle buttons. */
export function CalendarViewPicker({
  view,
  compact,
  todayDay,
  onChange,
}: ICalendarViewPickerProps) {
  const options: Record<CalendarView, { label: string; icon: ReactNode }> = {
    [CalendarView.Agenda]: { label: "Agenda", icon: <AgendaViewIcon /> },
    [CalendarView.Day]: { label: "Day", icon: <DayViewIcon day={todayDay} /> },
    [CalendarView.Week]: compact
      ? { label: `${compactWeekDays} days`, icon: <ThreeDayViewIcon /> }
      : { label: "Week", icon: <WeekViewIcon /> },
    [CalendarView.Month]: { label: "Month", icon: <MonthViewIcon /> },
  };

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
