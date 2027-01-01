import { useId, type ComponentProps } from "react";
import { Button } from "../../actions/Button";
import { DateTimeInput } from "../../forms/DateTimeInput";
import { TextField } from "../../forms/TextField";
import styles from "./styles.module.css";

type FieldProps = Pick<ComponentProps<"input">, "name" | "onChange"> & {
  value: string;
};

interface IDeadlineFieldsProps {
  date: FieldProps;
  time: FieldProps;
  onClear: () => void;
}

/** The optional date and time a to-do is due; both are entered or neither. */
export function DeadlineFields({ date, time, onClear }: IDeadlineFieldsProps) {
  const id = useId();
  return (
    <div className={styles.fields}>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={id}>
          Due date
        </label>
        <DateTimeInput id={id} type="date" {...date} />
      </div>
      <TextField label="Due time" type="time" {...time} />
      {/* iOS date inputs offer no way to empty them. */}
      {(date.value || time.value) && (
        <Button
          compact
          variant="plain"
          type="button"
          className={styles.clear}
          onClick={onClear}
        >
          Clear deadline
        </Button>
      )}
    </div>
  );
}
