import type { ComponentProps } from "react";
import styles from "./styles.module.css";

interface ISwitchProps extends Omit<
  ComponentProps<"input">,
  "type" | "role" | "className"
> {
  label: string;
}

export function Switch({ label, ...inputProps }: ISwitchProps) {
  return (
    <label className={styles.switch}>
      <span>{label}</span>
      <input
        {...inputProps}
        className={styles.input}
        type="checkbox"
        role="switch"
      />
    </label>
  );
}
