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
  /**
   * Opens the row's details from its text. Then only the circle toggles, so a
   * tap meant for the details can't complete the row.
   */
  onOpen?: () => void;
  children?: ReactNode;
}

/** A completion checkbox; the whole row toggles unless `onOpen` is given. */
export function CheckToggle({
  title,
  checked,
  disabled,
  busy,
  onChange,
  onOpen,
  children,
}: ICheckToggleProps) {
  const checkbox = (
    <>
      <input
        className={styles.checkbox}
        type="checkbox"
        checked={checked}
        disabled={disabled || busy}
        onChange={onChange}
        aria-label={onOpen ? title : undefined}
      />
      <span className={styles.indicator} aria-hidden="true">
        <span className={styles.mark}>
          <CheckIcon />
        </span>
      </span>
    </>
  );
  const content = (
    <span className={styles.content}>
      <span className={styles.title}>{title}</span>
      {children}
    </span>
  );

  if (onOpen)
    return (
      <div
        className={classes(styles.split, busy && styles.busy)}
        aria-busy={busy || undefined}
      >
        <label className={styles.circle}>{checkbox}</label>
        <button
          className={styles.open}
          type="button"
          aria-haspopup="dialog"
          disabled={disabled}
          onClick={onOpen}
        >
          {content}
        </button>
      </div>
    );

  return (
    <label
      className={classes(styles.label, busy && styles.busy)}
      aria-busy={busy || undefined}
    >
      {checkbox}
      {content}
    </label>
  );
}
