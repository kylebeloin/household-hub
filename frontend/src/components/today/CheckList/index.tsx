import { ViewTransition } from "react";
import { supportsNestedViewTransitions } from "../../../utils/motion";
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
  const canAnimateItems =
    supportsNestedViewTransitions &&
    items.some((item) => item.isChecked !== undefined);
  return (
    <ul
      className={
        canAnimateItems ? `${styles.list} ${styles.contained}` : styles.list
      }
    >
      {items.map((item) =>
        item.isChecked === undefined || !canAnimateItems ? (
          <CheckItem key={item.key} item={item} />
        ) : (
          <ViewTransition key={item.key} default="none" update="task-move">
            <CheckItem item={item} />
          </ViewTransition>
        ),
      )}
    </ul>
  );
}
