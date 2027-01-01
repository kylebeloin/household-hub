import { classes } from "../../../../utils/styles/classes";
import { Skeleton } from "../../../loading";
import styles from "./styles.module.css";

export function SingleDayStripFallback({ className }: { className?: string }) {
  return (
    <div className={classes(styles.strip, className)}>
      <span className={styles.heading}>
        <Skeleton width="3rem" />
        <Skeleton width="6rem" />
      </span>
    </div>
  );
}
