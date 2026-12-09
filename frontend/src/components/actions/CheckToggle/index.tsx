import type { ReactNode } from "react";
import { CheckIcon } from "../../icons";
import styles from "./styles.module.css";

interface ICheckToggleProps {
  title: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  children?: ReactNode;
}

/** A completion checkbox with the whole label as its tap target. */
export function CheckToggle({
  title,
  checked,
  disabled,
  onChange,
  children,
}: ICheckToggleProps) {
  return (
    <label className={styles.label}>
      <input
        className={styles.checkbox}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      <span className={styles.indicator} aria-hidden="true">
        <span className={styles.mark}>
          <CheckIcon />
        </span>
      </span>
      <span className={styles.content}>
        <span className={styles.title}>{title}</span>
        {children}
      </span>
    </label>
  );
}
