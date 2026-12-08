import type { ICheckItem } from "../../../view-models/today";
import { CheckItem } from "../CheckItem";
import styles from "./styles.module.css";

interface ICheckListProps {
  items: ICheckItem[];
  /** Shown when there is nothing to tick off. */
  empty: string;
}

export function CheckList({ items, empty }: ICheckListProps) {
  if (!items.length) return <p className={styles.empty}>{empty}</p>;
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <CheckItem key={item.key} item={item} />
      ))}
    </ul>
  );
}
