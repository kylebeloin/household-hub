import { useId } from "react";
import styles from "./styles.module.css";

interface ISegmentedOption<T extends string> {
  value: T;
  label: string;
  accessibleLabel?: string;
}

interface ISegmentedControlProps<T extends string> {
  label: string;
  options: readonly ISegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** A compact, single-selection group with native radio keyboard behavior. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: ISegmentedControlProps<T>) {
  const name = useId();
  return (
    <fieldset className={styles.field}>
      <legend className={styles.hidden}>{label}</legend>
      <span className={styles.label} aria-hidden="true">
        {label}
      </span>
      <div className={styles.track}>
        {options.map((option) => (
          <label className={styles.item} key={option.value}>
            <input
              className={styles.input}
              type="radio"
              name={name}
              value={option.value}
              aria-label={option.accessibleLabel}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span className={styles.option}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
