import { Skeleton } from "../../loading";
import styles from "./styles.module.css";

export function MemberListFallback() {
  return (
    <ul className={styles.list}>
      {["70%", "55%"].map((width) => (
        <li className={styles.member} key={width}>
          <Skeleton shape="circle" width="2.5rem" />
          <Skeleton width={width} />
        </li>
      ))}
    </ul>
  );
}
