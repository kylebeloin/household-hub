import { Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function CheckToggleFallback({ width }: { width: string }) {
  return (
    <span className={styles.row}>
      <Skeleton shape="circle" width="var(--space-6)" />
      <Skeleton width={width} />
    </span>
  );
}
