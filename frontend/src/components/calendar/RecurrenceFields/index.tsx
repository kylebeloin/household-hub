import { useId } from "react";
import type { IRecurrenceDraft } from "../../../view-models/calendar";
import {
  describeRecurrence,
  RepeatEnd,
  RepeatOption,
  weekdayCodes,
  weekdayNames,
} from "../../../view-models/calendar";
import { DateTimeInput } from "../../forms/DateTimeInput";
import styles from "./styles.module.css";

const intervalUnits: Partial<Record<RepeatOption, string>> = {
  [RepeatOption.Daily]: "days",
  [RepeatOption.Weekly]: "weeks",
  [RepeatOption.Weekdays]: "weekdays",
  [RepeatOption.Yearly]: "years",
};

const sundayFirst = [weekdayCodes[6], ...weekdayCodes.slice(0, 6)];

interface IRecurrenceFieldsProps {
  values: IRecurrenceDraft;
  /** Merges changed fields into the form; `useFormInput`'s `patch` fits. */
  patch: (values: Partial<IRecurrenceDraft>) => void;
  choices: { value: RepeatOption; label: string }[];
  disabled: boolean;
}

function isRepeatOption(value: string): value is RepeatOption {
  return (Object.values(RepeatOption) as string[]).includes(value);
}

function isRepeatEnd(value: string): value is RepeatEnd {
  return (Object.values(RepeatEnd) as string[]).includes(value);
}

function unitLabel(choice: { value: RepeatOption; label: string }) {
  return (
    intervalUnits[choice.value] ??
    choice.label.replace(/^Monthly on /, "months on ")
  );
}

/** Repeat frequency, interval, weekdays and end; the presets compile to an RRULE in the view-model. */
export function RecurrenceFields({
  values,
  patch,
  choices,
  disabled,
}: IRecurrenceFieldsProps) {
  const id = useId();
  const intervalEnabled =
    values.repeat !== RepeatOption.None &&
    values.repeat !== RepeatOption.Weekdays &&
    values.repeat !== RepeatOption.Custom;
  const repeats =
    values.repeat !== RepeatOption.None &&
    values.repeat !== RepeatOption.Custom;
  const selectedChoice = choices.find(
    (choice) => choice.value === values.repeat,
  );
  return (
    <fieldset
      className={styles.group}
      disabled={disabled}
      aria-label="Repeat options"
    >
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${id}-interval`}>
          Every
        </label>
        <div className={styles.controls}>
          <input
            className={styles.interval}
            id={`${id}-interval`}
            aria-label="Repeat interval"
            type="number"
            min={1}
            max={999}
            inputMode="numeric"
            disabled={!intervalEnabled}
            value={
              values.repeat === RepeatOption.Weekdays
                ? "1"
                : intervalEnabled
                  ? values.interval
                  : ""
            }
            onChange={(event) => patch({ interval: event.target.value })}
          />
          <div className={styles.unitSizer}>
            <span className={styles.unitMeasure} aria-hidden="true">
              {selectedChoice && unitLabel(selectedChoice)}
            </span>
            <select
              className={styles.unit}
              aria-label="Repeat frequency"
              value={values.repeat}
              onChange={(event) => {
                if (isRepeatOption(event.target.value))
                  patch({ repeat: event.target.value });
              }}
            >
              {choices.map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {unitLabel(choice)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      {values.repeat === RepeatOption.Custom && values.customRule && (
        <p className={styles.note}>
          {describeRecurrence(values.customRule)}. Choose another option to
          replace this rule.
        </p>
      )}
      {values.repeat === RepeatOption.Weekly && (
        <div className={styles.weekdayField}>
          <span className={styles.label} id={`${id}-weekdays`}>
            On
          </span>
          <div
            className={styles.choices}
            role="group"
            aria-labelledby={`${id}-weekdays`}
          >
            {sundayFirst.map((code) => (
              <label className={styles.day} key={code}>
                <input
                  className={styles.dayInput}
                  type="checkbox"
                  aria-label={weekdayNames[code]}
                  checked={values.weekdays.includes(code)}
                  onChange={(event) =>
                    patch({
                      weekdays: event.target.checked
                        ? [...values.weekdays, code]
                        : values.weekdays.filter((day) => day !== code),
                    })
                  }
                />
                {weekdayNames[code][0]}
              </label>
            ))}
          </div>
        </div>
      )}
      {repeats && (
        <div className={styles.endingField}>
          <label className={styles.label} htmlFor={`${id}-ends`}>
            Ends
          </label>
          <div className={styles.endControls}>
            <select
              className={styles.endType}
              id={`${id}-ends`}
              aria-label="Repeat ending"
              value={values.ends}
              onChange={(event) => {
                if (isRepeatEnd(event.target.value))
                  patch({ ends: event.target.value });
              }}
            >
              <option value={RepeatEnd.Never}>Never</option>
              <option value={RepeatEnd.OnDate}>On</option>
              <option value={RepeatEnd.AfterCount}>After</option>
            </select>
            {values.ends === RepeatEnd.OnDate && (
              <DateTimeInput
                aria-label="Repeat until"
                type="date"
                required
                value={values.until}
                onChange={(event) => patch({ until: event.target.value })}
              />
            )}
            {values.ends === RepeatEnd.AfterCount && (
              <div className={styles.countControl}>
                <input
                  className={styles.count}
                  id={`${id}-count`}
                  aria-label="Number of occurrences"
                  type="number"
                  min={1}
                  max={1000}
                  inputMode="numeric"
                  required
                  value={values.count}
                  onChange={(event) => patch({ count: event.target.value })}
                />
                <label className={styles.suffix} htmlFor={`${id}-count`}>
                  occurrences
                </label>
              </div>
            )}
          </div>
        </div>
      )}
    </fieldset>
  );
}
