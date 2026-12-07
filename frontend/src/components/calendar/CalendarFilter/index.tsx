import type { ICalendar } from "../../../models";
import styles from "./styles.module.css";

interface ICalendarFilterProps {
  calendars: (ICalendar & { visible: boolean })[];
  disabled: boolean;
  onToggle: (calendarId: string) => void;
}

/** Shows or hides each calendar; the choice is saved to the user's settings. */
export function CalendarFilter({
  calendars,
  disabled,
  onToggle,
}: ICalendarFilterProps) {
  return (
    <fieldset className={styles.filter} disabled={disabled}>
      <legend className={styles.legend}>Calendars</legend>
      {calendars.map((calendar) => (
        <label className={styles.option} key={calendar.id}>
          <input
            className={styles.checkbox}
            type="checkbox"
            checked={calendar.visible}
            onChange={() => onToggle(calendar.id)}
          />
          <span
            className={styles.swatch}
            style={{ backgroundColor: calendar.color }}
            aria-hidden="true"
          />
          {calendar.name}
          {calendar.readOnly && (
            <span className={styles.muted}>(read-only)</span>
          )}
        </label>
      ))}
    </fieldset>
  );
}
