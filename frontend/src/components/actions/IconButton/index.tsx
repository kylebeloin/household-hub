import type { ComponentProps, ReactNode } from "react";
import { Tooltip } from "../../overlays";
import styles from "./styles.module.css";

interface IIconButtonProps extends Omit<
  ComponentProps<"button">,
  "aria-label" | "className" | "children" | "type"
> {
  /** The accessible name, also shown as a tooltip on hover. */
  label: string;
  /** An icon from `components/icons`. */
  children: ReactNode;
  type?: "button" | "submit";
  danger?: boolean;
}

/** A square button that shows only an icon. */
export function IconButton({
  label,
  children,
  type = "button",
  danger = false,
  ...buttonProps
}: IIconButtonProps) {
  return (
    <Tooltip content={label}>
      {(trigger) => (
        <button
          {...buttonProps}
          {...trigger}
          className={danger ? styles.danger : styles.button}
          type={type}
          aria-label={label}
        >
          <span className={styles.icon}>{children}</span>
        </button>
      )}
    </Tooltip>
  );
}
