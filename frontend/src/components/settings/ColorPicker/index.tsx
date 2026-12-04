import styles from "./styles.module.css";

interface IColorPickerProps {
  color: string | null;
  onChange: (color: string | null) => void;
  disabled?: boolean;
}

const presets = [
  { name: "Blue", value: "#315d8a" },
  { name: "Purple", value: "#805392" },
  { name: "Red", value: "#a43f52" },
  { name: "Green", value: "#39745e" },
  { name: "Orange", value: "#8b5a28" },
];

export function ColorPicker({ color, onChange, disabled }: IColorPickerProps) {
  return (
    <fieldset className={styles.fieldset} disabled={disabled}>
      <legend>Personal color</legend>
      <div className={styles.options}>
        <label className={styles.option}>
          <input
            type="radio"
            name="color"
            checked={color === null}
            onChange={() => onChange(null)}
          />
          Default
        </label>
        {presets.map((preset) => (
          <label className={styles.option} key={preset.value}>
            <input
              type="radio"
              name="color"
              checked={color?.toLowerCase() === preset.value}
              onChange={() => onChange(preset.value)}
            />
            <span
              className={styles.swatch}
              style={{ backgroundColor: preset.value }}
              aria-hidden="true"
            />
            {preset.name}
          </label>
        ))}
      </div>
      <label className={styles.label} htmlFor="custom-color">
        Custom hex color
      </label>
      <input
        className={styles.input}
        id="custom-color"
        value={color ?? ""}
        onChange={(event) => onChange(event.target.value || null)}
        placeholder="#123456"
        maxLength={7}
        aria-describedby="color-help"
      />
      <small id="color-help">
        Enter a six-digit hex color, such as #123456, or leave blank for the
        default.
      </small>
    </fieldset>
  );
}
