import { Skeleton } from "../../loading";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import fieldStyles from "../CalendarFields/styles.module.css";
import styles from "./styles.module.css";

export function CalendarSettingsItemSkeleton({
  "aria-hidden": ariaHidden,
}: {
  "aria-hidden": true;
}) {
  return (
    <li className={styles.item} aria-hidden={ariaHidden}>
      <p className={styles.summary}>
        <span className={styles.swatch} />
        <span className={styles.name}>
          <Skeleton width="10rem" />
        </span>
        <Skeleton shape="circle" width="1.25rem" />
      </p>
      <FormGroup>
        <FormRow>
          <div className={fieldStyles.field}>
            <Skeleton width="3rem" />
            <Skeleton shape="control" width="100%" />
          </div>
        </FormRow>
        <FormRow>
          <div className={fieldStyles.field}>
            <Skeleton width="3rem" />
            <Skeleton shape="control" width="3rem" />
          </div>
        </FormRow>
        <FormRow>
          <div className={fieldStyles.field}>
            <Skeleton width="5rem" />
            <Skeleton shape="control" width="100%" />
          </div>
        </FormRow>
      </FormGroup>
      <div className={styles.actions}>
        <Skeleton shape="control" width="4rem" />
        <Skeleton shape="control" width="5rem" />
      </div>
    </li>
  );
}
