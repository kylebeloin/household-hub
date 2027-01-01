import type { ICalendar } from "../../../models";
import { Button } from "../../actions/Button";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { Switch } from "../../forms/Switch";
import { ReadOnlyMark } from "../ReadOnlyMark";
import styles from "./styles.module.css";

interface ICalendarFilterProps {
  calendars: (ICalendar & { visible: boolean })[];
  /** The choices differ from the saved settings. */
  changed: boolean;
  saving: boolean;
  onToggle: (calendarId: string) => void;
  onSave: () => void;
  onReset: () => void;
}

/** Shows or hides each calendar at once; Save keeps the choice in the user's settings. */
export function CalendarFilter({
  calendars,
  changed,
  saving,
  onToggle,
  onSave,
  onReset,
}: ICalendarFilterProps) {
  return (
    <fieldset className={styles.filter} disabled={saving}>
      <legend className={styles.legend}>Calendars</legend>
      <FormGroup>
        {calendars.map((calendar) => (
          <FormRow key={calendar.id}>
            <Switch
              label={
                <span className={styles.name}>
                  <span
                    className={styles.swatch}
                    style={{ backgroundColor: calendar.color }}
                    aria-hidden="true"
                  />
                  {calendar.name}
                  {calendar.readOnly && <ReadOnlyMark />}
                </span>
              }
              checked={calendar.visible}
              onChange={() => onToggle(calendar.id)}
            />
          </FormRow>
        ))}
      </FormGroup>
      {changed && (
        <span className={styles.actions}>
          <Button variant="primary" compact type="button" onClick={onSave}>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button compact type="button" onClick={onReset}>
            Reset
          </Button>
        </span>
      )}
    </fieldset>
  );
}
