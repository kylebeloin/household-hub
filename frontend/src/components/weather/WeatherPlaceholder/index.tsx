import { WeatherIcon } from "../../icons";
import styles from "./styles.module.css";

/** Holds the forecast's place until there is a weather source. */
export function WeatherPlaceholder() {
  return (
    <span
      className={styles.weather}
      role="img"
      aria-label="Weather not available yet"
    >
      <span className={styles.icon}>
        <WeatherIcon />
      </span>
      <span>--°</span>
    </span>
  );
}
