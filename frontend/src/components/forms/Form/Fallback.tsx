import type { PropsWithChildren } from "react";
import { Skeleton } from "../../loading";
import messageStyles from "../FormMessages/styles.module.css";
import styles from "./styles.module.css";

interface IFormFallbackProps extends PropsWithChildren {
  submitWidth?: string;
}

/** A form's frame, empty message lines and submit button around field fallbacks. */
export function FormFallback({
  submitWidth = "7rem",
  children,
}: IFormFallbackProps) {
  return (
    <div className={styles.form}>
      <div className={styles.fields}>
        {children}
        <p className={messageStyles.error} />
        <p />
        <span className={styles.submitFallback}>
          <Skeleton shape="control" width={submitWidth} />
        </span>
      </div>
    </div>
  );
}
