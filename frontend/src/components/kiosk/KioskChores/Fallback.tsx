import { LoadingRegion, Skeleton } from "../../loading";
import itemStyles from "../../chore/DueChoreItem/styles.module.css";
import listStyles from "../../chore/DueChoreList/styles.module.css";

export function KioskChoresFallback() {
  return (
    <LoadingRegion label="Loading chores">
      <ul className={listStyles.list}>
        {["55%", "40%"].map((width) => (
          <li className={itemStyles.item} key={width}>
            <Skeleton width={width} />
            <Skeleton shape="control-sm" width="7rem" />
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}
