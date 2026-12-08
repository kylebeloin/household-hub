import { LockIcon } from "../../icons";
import styles from "./styles.module.css";

/** Marks a calendar that cannot be changed here, such as an imported one. */
export function ReadOnlyMark() {
  return (
    <span className={styles.mark} role="img" aria-label="Read-only">
      <LockIcon />
    </span>
  );
}
