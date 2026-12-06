import styles from "./styles.module.css";

interface IColorPickerProps {
  color: string | null;
  defaultColor: string;
  onChange: (color: string | null) => void;
  disabled?: boolean;
}

export function ColorPicker({
  color,
  defaultColor,
  onChange,
  disabled,
}: IColorPickerProps) {
  return (
    <div className={styles.container}>
      <label className={styles.label} htmlFor="personal-color">
        Personal color
      </label>
      <div className={styles.controls}>
        <input
          className={styles.input}
          id="personal-color"
          type="color"
          value={color ?? defaultColor}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
        />
        <button
          className={styles.reset}
          type="button"
          onClick={() => onChange(null)}
          disabled={disabled || color === null}
        >
          Use default
        </button>
      </div>
    </div>
  );
}
