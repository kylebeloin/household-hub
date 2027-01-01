import { classes } from "../../../../utils/styles/classes";
import { Skeleton } from "../../../loading";
import styles from "./styles.module.css";

export function MultiDayStripFallback({
  days,
  className,
}: {
  days: number;
  className?: string;
}) {
  return (
    <div className={classes(styles.strip, className)}>
      {Array.from({ length: days }, (_, index) => (
        <span key={index} className={styles.day}>
          <Skeleton width="1rem" />
          <Skeleton shape="circle" width="1.875rem" />
        </span>
      ))}
    </div>
  );
}
