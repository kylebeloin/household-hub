import { useId } from "react";
import type { IEventDraft } from "../../../view-models/calendar";
import {
  describeRecurrence,
  RepeatEnd,
  RepeatOption,
  weekdayCodes,
  weekdayNames,
} from "../../../view-models/calendar";
import styles from "./styles.module.css";

const intervalUnits: Partial<Record<RepeatOption, string>> = {
  [RepeatOption.Daily]: "days",
  [RepeatOption.Weekly]: "weeks",
  [RepeatOption.MonthlyByDate]: "months",
  [RepeatOption.MonthlyByWeekday]: "months",
  [RepeatOption.Yearly]: "years",
};

interface IRecurrenceFieldsProps {
  values: IEventDraft;
  set: <K extends keyof IEventDraft>(name: K, value: IEventDraft[K]) => void;
  choices: { value: RepeatOption; label: string }[];
  disabled: boolean;
}

function isRepeatOption(value: string): value is RepeatOption {
  return (Object.values(RepeatOption) as string[]).includes(value);
}

function isRepeatEnd(value: string): value is RepeatEnd {
  return (Object.values(RepeatEnd) as string[]).includes(value);
}

/** Repeat frequency, interval, weekdays and end; the presets compile to an RRULE in the view-model. */
export function RecurrenceFields({
  values,
  set,
  choices,
  disabled,
}: IRecurrenceFieldsProps) {
  const id = useId();
  const unit = intervalUnits[values.repeat];
  const repeats =
    values.repeat !== RepeatOption.None &&
    values.repeat !== RepeatOption.Custom;
  return (
    <fieldset className={styles.group} disabled={disabled}>
      <legend className={styles.legend}>Repeat</legend>
      <select
        className={styles.control}
        aria-label="Repeat"
        value={values.repeat}
        onChange={(event) => {
          if (isRepeatOption(event.target.value))
            set("repeat", event.target.value);
        }}
      >
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
      {values.repeat === RepeatOption.Custom && values.customRule && (
        <p className={styles.note}>
          {describeRecurrence(values.customRule)}. Choose another option to
          replace this rule.
        </p>
      )}
      {unit && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${id}-interval`}>
            Every
          </label>
          <span className={styles.choice}>
            <input
              className={styles.control}
              id={`${id}-interval`}
              type="number"
              min={1}
              max={999}
              inputMode="numeric"
              value={values.interval}
              onChange={(event) => set("interval", event.target.value)}
            />
            {unit}
          </span>
        </div>
      )}
      {values.repeat === RepeatOption.Weekly && (
        <fieldset className={styles.group}>
          <legend className={styles.legend}>On</legend>
          <div className={styles.choices}>
            {weekdayCodes.map((code) => (
              <label className={styles.choice} key={code}>
                <input
                  type="checkbox"
                  checked={values.weekdays.includes(code)}
                  onChange={(event) =>
                    set(
                      "weekdays",
                      event.target.checked
                        ? [...values.weekdays, code]
                        : values.weekdays.filter((day) => day !== code),
                    )
                  }
                />
                {weekdayNames[code]}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {repeats && (
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor={`${id}-ends`}>
              Ends
            </label>
            <select
              className={styles.control}
              id={`${id}-ends`}
              value={values.ends}
              onChange={(event) => {
                if (isRepeatEnd(event.target.value))
                  set("ends", event.target.value);
              }}
            >
              <option value={RepeatEnd.Never}>Never</option>
              <option value={RepeatEnd.OnDate}>On a date</option>
              <option value={RepeatEnd.AfterCount}>
                After a number of times
              </option>
            </select>
          </div>
          {values.ends === RepeatEnd.OnDate && (
            <div className={styles.field}>
              <label className={styles.label} htmlFor={`${id}-until`}>
                Last date
              </label>
              <input
                className={styles.control}
                id={`${id}-until`}
                type="date"
                required
                value={values.until}
                onChange={(event) => set("until", event.target.value)}
              />
            </div>
          )}
          {values.ends === RepeatEnd.AfterCount && (
            <div className={styles.field}>
              <label className={styles.label} htmlFor={`${id}-count`}>
                Times
              </label>
              <input
                className={styles.control}
                id={`${id}-count`}
                type="number"
                min={1}
                max={1000}
                inputMode="numeric"
                required
                value={values.count}
                onChange={(event) => set("count", event.target.value)}
              />
            </div>
          )}
        </div>
      )}
    </fieldset>
  );
}
