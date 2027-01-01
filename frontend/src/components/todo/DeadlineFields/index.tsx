import { useId } from "react";
import type { IDeadlineDraft } from "../../../view-models/todo";
import { IconButton } from "../../actions/IconButton";
import { DateTimeInput } from "../../forms/DateTimeInput";
import styles from "./styles.module.css";

interface IDeadlineFieldsProps {
  date: string;
  time: string;
  onChange: (value: IDeadlineDraft) => void;
}

/** The optional date and time a to-do is due; both are entered or neither. */
export function DeadlineFields({ date, time, onChange }: IDeadlineFieldsProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        Due
      </label>
      <DateTimeInput
        id={id}
        type="datetime-local"
        value={date && time ? `${date}T${time}` : ""}
        onChange={(event) => {
          const [nextDate = "", nextTime = ""] = event.target.value.split("T");
          onChange({ date: nextDate, time: nextTime });
        }}
      />
      {(date || time) && (
        <IconButton
          label="Clear deadline"
          onClick={() => onChange({ date: "", time: "" })}
        >
          <span aria-hidden="true">×</span>
        </IconButton>
      )}
    </div>
  );
}
