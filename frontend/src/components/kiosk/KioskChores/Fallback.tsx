import { LoadingRegion } from "../../loading";
import { DueChoreItemFallback } from "../../chore/DueChoreItem/Fallback";
import listStyles from "../../chore/DueChoreList/styles.module.css";

export function KioskChoresFallback() {
  return (
    <LoadingRegion label="Loading chores">
      <ul className={listStyles.list}>
        {["55%", "40%"].map((width) => (
          <DueChoreItemFallback key={width} width={width} />
        ))}
      </ul>
    </LoadingRegion>
  );
}
