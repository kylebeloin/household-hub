import { useTheme } from "../../../contexts/theme";
import { Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function AgendaItemSkeleton({
  "aria-hidden": ariaHidden,
}: {
  "aria-hidden": true;
}) {
  const aurora = useTheme().family === "aurora";
  return (
    <li className={styles.entry} aria-hidden={ariaHidden}>
      <div className={styles.item}>
        <span className={styles.swatch} />
        <span className={styles.time}>
          <Skeleton width="4.5rem" />
        </span>
        <span className={styles.body}>
          <span className={styles.title}>
            <Skeleton width="65%" />
          </span>
        </span>
        {aurora && (
          <span className={styles.meta}>
            <Skeleton shape="circle" width="1.75rem" />
          </span>
        )}
      </div>
    </li>
  );
}
