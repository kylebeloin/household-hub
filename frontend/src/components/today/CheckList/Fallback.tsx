import { LoadingRegion, Skeleton } from "../../loading";
import styles from "./styles.module.css";

interface ICheckListFallbackProps {
  label: string;
}

export function CheckListFallback({ label }: ICheckListFallbackProps) {
  return (
    <LoadingRegion label={label}>
      <ul className={styles.list}>
        {["60%", "45%", "70%"].map((width) => (
          <li className={styles.row} key={width}>
            <Skeleton width="1.25rem" />
            <Skeleton width={width} />
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}
