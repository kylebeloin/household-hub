import { useForm } from "../Form";
import styles from "./styles.module.css";

/** Live regions stay mounted so screen readers announce changes to their content. */
export function FormMessages() {
  const { error, message } = useForm();
  return (
    <>
      <p className={styles.error} role="alert">
        {error}
      </p>
      <p role="status" aria-live="polite">
        {message}
      </p>
    </>
  );
}
