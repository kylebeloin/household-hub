import type { ReactNode } from "react";
import { classes } from "../../../utils/styles/classes";
import { CheckIcon } from "../../icons";
import styles from "./styles.module.css";

interface ICheckToggleProps {
  title: string;
  checked: boolean;
  disabled?: boolean;
  /** Blocks input while work is in flight, without the disabled dim. */
  busy?: boolean;
  onChange: () => void;
  children?: ReactNode;
}

/** A completion checkbox with the whole label as its tap target. */
export function CheckToggle({
  title,
  checked,
  disabled,
  busy,
  onChange,
  children,
}: ICheckToggleProps) {
  return (
    <label
      className={classes(styles.label, busy && styles.busy)}
      aria-busy={busy || undefined}
    >
      <input
        className={styles.checkbox}
        type="checkbox"
        checked={checked}
        disabled={disabled || busy}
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
