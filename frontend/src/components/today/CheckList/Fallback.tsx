import { CheckToggleFallback } from "../../actions/CheckToggle/Fallback";
import { LoadingRegion } from "../../loading";
import styles from "./styles.module.css";

interface ICheckListFallbackProps {
  label: string;
}

export function CheckListFallback({ label }: ICheckListFallbackProps) {
  return (
    <LoadingRegion label={label}>
      <ul className={styles.list}>
        {["60%", "45%", "70%"].map((width) => (
          <li className={styles.item} key={width}>
            <CheckToggleFallback width={width} />
          </li>
        ))}
      </ul>
    </LoadingRegion>
  );
}
