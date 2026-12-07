import { FormFallback } from "../../forms/Form/Fallback";
import { TextFieldFallback } from "../../forms/TextField/Fallback";
import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function GroceriesFallback() {
  return (
    <LoadingRegion label="Loading grocery lists">
      <div className={styles.toolbar}>
        <div className={styles.subheading}>
          <Skeleton width="6rem" />
        </div>
        <Skeleton shape="control" width="5.25rem" />
      </div>
      <ul className={styles.list}>
        {["50%", "35%"].map((width) => (
          <li className={styles.item} key={width}>
            <Skeleton width={width} />
          </li>
        ))}
      </ul>
      <div className={styles.subheading}>
        <Skeleton width="6rem" />
      </div>
      <FormFallback submitWidth="7rem">
        <TextFieldFallback />
        <TextFieldFallback help />
      </FormFallback>
      <div className={styles.subheading}>
        <Skeleton width="6rem" />
      </div>
      <div className={styles.search}>
        <TextFieldFallback />
        <Skeleton shape="control" width="5rem" />
      </div>
    </LoadingRegion>
  );
}
