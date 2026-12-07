import { Link } from "react-router";
import type { IGroceryList } from "../../../models";
import { groceryPath } from "../../../view-models/grocery";
import styles from "./styles.module.css";

interface IGroceryListSummaryProps {
  list: IGroceryList;
}

/** A link to a list with its tag and how many items are checked. */
export function GroceryListSummary({ list }: IGroceryListSummaryProps) {
  return (
    <span className={styles.summary}>
      <Link className={styles.name} to={groceryPath(list.id)}>
        {list.name}
      </Link>
      {list.tag && <span className={styles.tag}>{list.tag}</span>}
      <span className={styles.progress}>
        {list.checkedCount} of {list.itemCount} checked
      </span>
    </span>
  );
}
