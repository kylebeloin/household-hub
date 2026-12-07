import { FormFallback } from "../../forms/Form/Fallback";
import { TextFieldFallback } from "../../forms/TextField/Fallback";
import { LoadingRegion, Skeleton } from "../../loading";
import itemStyles from "../GroceryItem/styles.module.css";
import styles from "./styles.module.css";

export function GroceryListFallback() {
  return (
    <LoadingRegion label="Loading grocery list">
      <div className={styles.header}>
        <span className={styles.heading}>
          <Skeleton width="10rem" />
        </span>
      </div>
      <p className={styles.status}>
        <Skeleton width="7rem" />
      </p>
      <div className={styles.actions}>
        <Skeleton shape="control" width="8rem" />
        <Skeleton shape="control" width="3.5rem" />
        <Skeleton shape="control" width="4.5rem" />
      </div>
      <ul className={styles.list}>
        {["40%", "55%", "30%", "45%"].map((width) => (
          <li className={itemStyles.item} key={width}>
            <Skeleton width={width} />
          </li>
        ))}
      </ul>
      <div className={styles.subheading}>
        <Skeleton width="6rem" />
      </div>
      <FormFallback submitWidth="6rem">
        <TextFieldFallback />
      </FormFallback>
    </LoadingRegion>
  );
}
