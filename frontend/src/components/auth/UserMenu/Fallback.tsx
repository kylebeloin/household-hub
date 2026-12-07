import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function UserMenuFallback() {
  return (
    <LoadingRegion label="Checking your session" className={styles.menu}>
      <Skeleton shape="circle" width="2.5rem" />
      <Skeleton width="6rem" />
      <Skeleton shape="control-sm" width="5rem" />
    </LoadingRegion>
  );
}
