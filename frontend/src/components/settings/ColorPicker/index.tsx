import type { ReactNode } from "react";
import { Button } from "../../actions/Button";
import styles from "./styles.module.css";

interface IColorPickerProps {
  color: string | null;
  defaultColor: string;
  onChange: (color: string | null) => void;
  disabled?: boolean;
  /** Shown before the input, such as an avatar in the chosen colour. */
  preview?: ReactNode;
}

export function ColorPicker({
  color,
  defaultColor,
  onChange,
  disabled,
  preview,
}: IColorPickerProps) {
  return (
    <div className={styles.container}>
      <label className={styles.label} htmlFor="personal-color">
        Personal color
      </label>
      <div className={styles.controls}>
        {preview}
        <input
          className={styles.input}
          id="personal-color"
          type="color"
          value={color ?? defaultColor}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
        />
        <Button
          type="button"
          onClick={() => onChange(null)}
          disabled={disabled || color === null}
        >
          Use default
        </Button>
      </div>
    </div>
  );
}
