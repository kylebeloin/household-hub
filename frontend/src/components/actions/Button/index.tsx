import type { ComponentPropsWithRef } from "react";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

interface IButtonProps extends ComponentPropsWithRef<"button"> {
  variant?:
    | "secondary"
    | "outline"
    | "outline-transparent"
    | "primary"
    | "danger-quiet"
    | "danger"
    | "plain";
  compact?: boolean;
  /** Whether the button is part of a grouped set of buttons */
  grouped?: boolean;
}

export function Button({
  className,
  variant = "secondary",
  compact = false,
  grouped = false,
  ...props
}: IButtonProps) {
  return (
    <button
      className={classes(
        styles.button,
        variant !== "outline" && styles[variant],
        compact && styles.compact,
        grouped && styles.grouped,
        className,
      )}
      {...props}
    />
  );
}
