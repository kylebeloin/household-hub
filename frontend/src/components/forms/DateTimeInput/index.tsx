import { useState, type ComponentProps, type MouseEvent } from "react";
import { Temporal } from "../../../utils/time";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

interface IDateTimeInputProps extends Omit<
  ComponentProps<"input">,
  "className" | "onClick" | "type" | "value"
> {
  type: "date" | "datetime-local";
  value: string;
}

function displayParts(value: string) {
  if (!value) return null;
  const [dateValue, timeValue] = value.split("T");
  const date = Temporal.PlainDate.from(dateValue);
  const dateText = [
    date.toLocaleString(undefined, { weekday: "short" }),
    date.day,
    date.toLocaleString(undefined, { month: "short" }),
    ...(date.year === Temporal.Now.plainDateISO().year ? [] : [date.year]),
  ].join(" ");
  const timeText = timeValue
    ? Temporal.PlainTime.from(timeValue).toLocaleString(undefined, {
        hour: "numeric",
        minute: "2-digit",
      })
    : null;
  return { dateText, timeText };
}

/** A native date picker with a compact, readable value when not being edited. */
export function DateTimeInput({ type, value, ...props }: IDateTimeInputProps) {
  const [native, setNative] = useState(
    () =>
      typeof HTMLInputElement === "undefined" ||
      typeof HTMLInputElement.prototype.showPicker !== "function",
  );
  const display = displayParts(value);

  function openPicker(event: MouseEvent<HTMLInputElement>) {
    if (native) return;
    try {
      event.currentTarget.showPicker();
    } catch (error) {
      if (
        !(error instanceof DOMException) ||
        !["InvalidStateError", "NotAllowedError", "SecurityError"].includes(
          error.name,
        )
      )
        throw error;
      setNative(true);
    }
  }

  return (
    <div className={classes(styles.picker, native && styles.native)}>
      <span className={styles.display} aria-hidden="true">
        {display ? (
          <>
            <span>{display.dateText}</span>
            {display.timeText && (
              <span className={styles.time}>{display.timeText}</span>
            )}
          </>
        ) : (
          <span>
            {type === "date" ? "Select date" : "Select date and time"}
          </span>
        )}
      </span>
      <input
        {...props}
        className={styles.input}
        type={type}
        value={value}
        onClick={openPicker}
      />
    </div>
  );
}
