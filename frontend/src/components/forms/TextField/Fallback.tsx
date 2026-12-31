import { Skeleton } from "../../loading";
import styles from "./styles.module.css";

interface ITextFieldFallbackProps {
  /** Reserve a line for the field's help text. */
  help?: boolean;
}

export function TextFieldFallback({ help }: ITextFieldFallbackProps) {
  return (
    <div className={styles.field}>
      <Skeleton width="6rem" />
      <Skeleton shape="control" width="100%" />
      {help && (
        <small className={styles.help}>
          <Skeleton width="80%" />
        </small>
      )}
    </div>
  );
}
