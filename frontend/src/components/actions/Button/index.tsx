import type { ComponentPropsWithRef } from "react";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

interface IButtonProps extends ComponentPropsWithRef<"button"> {
  variant?:
    | "outline"
    | "outline-transparent"
    | "primary"
    | "danger-outline"
    | "danger"
    | "plain";
  compact?: boolean;
}

export function Button({
  className,
  variant = "outline",
  compact = false,
  ...props
}: IButtonProps) {
  return (
    <button
      className={classes(
        styles.button,
        variant !== "outline" && styles[variant],
        compact && styles.compact,
        className,
      )}
      {...props}
    />
  );
}
