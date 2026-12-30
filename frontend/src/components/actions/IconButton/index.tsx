import type { ComponentProps, ReactNode } from "react";
import { classes } from "../../../utils/styles/classes";
import { Tooltip } from "../../overlays";
import styles from "./styles.module.css";

interface IIconButtonProps extends Omit<
  ComponentProps<"button">,
  "aria-label" | "children" | "type"
> {
  /** The accessible name, also shown as a tooltip on hover. */
  label: string;
  /** An icon from `components/icons`. */
  children: ReactNode;
  type?: "button" | "submit";
  danger?: boolean;
  /** `quiet` has no border or fill, for repeated per-row buttons; `primary` is filled with the accent. */
  variant?: "quiet" | "primary";
}

/** A square button that shows only an icon. */
export function IconButton({
  label,
  children,
  className,
  type = "button",
  danger = false,
  variant,
  ...buttonProps
}: IIconButtonProps) {
  return (
    <Tooltip content={label}>
      {(trigger) => (
        <button
          {...buttonProps}
          {...trigger}
          className={classes(
            danger ? styles.danger : variant ? styles[variant] : styles.button,
            className,
          )}
          type={type}
          aria-label={label}
        >
          <span className={styles.icon}>{children}</span>
        </button>
      )}
    </Tooltip>
  );
}
