import type { ComponentProps, ReactNode } from "react";
import styles from "./styles.module.css";

interface ISwitchProps extends Omit<
  ComponentProps<"input">,
  "type" | "role" | "className"
> {
  label: ReactNode;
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
