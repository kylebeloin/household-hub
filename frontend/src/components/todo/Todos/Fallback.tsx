import { FormFallback } from "../../forms/Form/Fallback";
import { TextFieldFallback } from "../../forms/TextField/Fallback";
import { LoadingRegion, Skeleton } from "../../loading";
import { AssigneeSelectFallback } from "../AssigneeSelect/Fallback";
import itemStyles from "../TodoItem/styles.module.css";
import tabStyles from "../TodoTabs/styles.module.css";
import styles from "./styles.module.css";

export function TodosFallback() {
  return (
    <LoadingRegion label="Loading to-dos">
      <div className={styles.toolbar}>
        <div className={tabStyles.tabs}>
          <Skeleton shape="control" width="3.75rem" />
          <Skeleton shape="control" width="5.75rem" />
        </div>
        <Skeleton shape="control" width="5.25rem" />
      </div>
      <div className={styles.statusFilter}>
        <Skeleton width="3rem" />
        <Skeleton shape="control" width="10rem" />
      </div>
      <ul className={styles.list}>
        {["60%", "45%", "70%"].map((width) => (
          <li className={itemStyles.item} key={width}>
            <div className={itemStyles.row}>
              <Skeleton width={width} />
              <div className={itemStyles.controls}>
                <Skeleton shape="control-sm" width="2.75rem" />
                <Skeleton shape="control-sm" width="3.75rem" />
              </div>
            </div>
            <AssigneeSelectFallback />
            <p className={itemStyles.error} />
          </li>
        ))}
      </ul>
      <div className={styles.subheading}>
        <Skeleton width="7rem" />
      </div>
      <FormFallback submitWidth="6.5rem">
        <TextFieldFallback />
        <AssigneeSelectFallback />
      </FormFallback>
    </LoadingRegion>
  );
}
