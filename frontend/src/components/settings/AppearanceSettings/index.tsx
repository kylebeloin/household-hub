import { useTheme } from "../../../contexts/theme";
import { ColorScheme } from "../../../models";
import { Button } from "../../actions/Button";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

const schemeLabels: Record<ColorScheme, string> = {
  [ColorScheme.System]: "System",
  [ColorScheme.Light]: "Light",
  [ColorScheme.Dark]: "Dark",
};

/** Theme and light or dark mode, saved on this device rather than the account. */
export function AppearanceSettings() {
  const { theme, options, setTheme } = useTheme();

  return (
    <Card className={styles.card} aria-labelledby="appearance-heading">
      <h2 id="appearance-heading">Appearance</h2>
      <p className={styles.help}>Saved on this device only.</p>
      <fieldset className={styles.themes}>
        <legend className={styles.legend}>Theme</legend>
        {options.map((option) => (
          <label key={option.id} className={styles.theme}>
            <input
              className={styles.input}
              type="radio"
              name="theme"
              value={option.id}
              checked={theme.theme === option.id}
              onChange={() => setTheme({ ...theme, theme: option.id })}
            />
            {/* Draws the option in its own palette; see themes/classic.css. */}
            <span
              className={styles.swatch}
              data-theme-preview
              data-palette={option.palette}
              aria-hidden
            >
              <span className={styles.surface}>
                <span className={styles.line} />
                <span className={styles.accent} />
              </span>
            </span>
            <span className={styles.name}>{option.name}</span>
          </label>
        ))}
      </fieldset>
      <div className={styles.schemes} role="group" aria-label="Mode">
        {Object.values(ColorScheme).map((option) => (
          <Button
            key={option}
            className={styles.scheme}
            type="button"
            aria-pressed={theme.scheme === option}
            onClick={() => setTheme({ ...theme, scheme: option })}
          >
            {schemeLabels[option]}
          </Button>
        ))}
      </div>
    </Card>
  );
}
