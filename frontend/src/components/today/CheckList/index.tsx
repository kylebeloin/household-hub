import { ViewTransition } from "react";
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
  // Flat transition snapshots escape their scroll container's clipping.
  const canAnimateItems =
    typeof CSS !== "undefined" &&
    CSS.supports?.("view-transition-group", "contain") === true;
  return (
    <ul className={styles.list}>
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
