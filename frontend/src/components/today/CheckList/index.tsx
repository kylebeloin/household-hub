import { ViewTransition } from "react";
import { supportsNestedViewTransitions } from "../../../utils/motion";
import { classes } from "../../../utils/styles/classes";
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
  if (!canAnimateItems)
    return (
      <ul className={styles.list}>
        {items.map((item) => (
          <CheckItem key={item.key} item={item} />
        ))}
      </ul>
    );
  // React names the list only when its own rows change, never on page or tab enter and exit.
  return (
    <ViewTransition default="none" update="task-checklist">
      <ul className={classes(styles.list, styles.contained)}>
        {items.map((item) =>
          item.isChecked === undefined ? (
            <CheckItem key={item.key} item={item} />
          ) : (
            <ViewTransition key={item.key} default="none" update="task-move">
              <CheckItem item={item} />
            </ViewTransition>
          ),
        )}
      </ul>
    </ViewTransition>
  );
}
