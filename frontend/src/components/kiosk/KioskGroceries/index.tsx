import { useId, useState } from "react";
import { Link } from "react-router";
import {
  groceryPath,
  useGroceryListViewModel,
  useKioskGroceriesViewModel,
} from "../../../view-models/grocery";
import { AddGroceryItemForm } from "../../grocery/AddGroceryItemForm";
import { GroceryListBoundary } from "../../grocery/GroceryListBoundary";
import { GroceryOverviewBoundary } from "../../grocery/GroceryOverviewBoundary";
import { Modal } from "../../overlays";
import { KioskGroceriesFallback } from "./Fallback";
import styles from "./styles.module.css";

function KioskGroceryList() {
  const vm = useGroceryListViewModel();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <p className={styles.summary}>
        <Link className={styles.listName} to={groceryPath(vm.list.id)}>
          {vm.list.name}
        </Link>
        <span className={styles.remaining}>{vm.remaining} left</span>
      </p>
      {vm.remaining ? (
        vm.groups.map((group) => (
          <div className={styles.group} key={group.category ?? ""}>
            {vm.groups.length > 1 && (
              <p className={styles.category}>{group.category ?? "Other"}</p>
            )}
            <ul className={styles.items}>
              {group.items.map((item) => (
                <li className={styles.item} key={item.id}>
                  {item.name}
                  {item.quantity && (
                    <span className={styles.quantity}> · {item.quantity}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))
      ) : (
        <p className={styles.empty}>Nothing left to buy.</p>
      )}
      <button
        className={styles.add}
        type="button"
        disabled={vm.disabled}
        onClick={() => setAdding(true)}
      >
        Add to list
      </button>
      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title={`Add to ${vm.list.name}`}
      >
        <AddGroceryItemForm
          categories={vm.categories}
          onAdd={vm.addItem}
          onAdded={() => setAdding(false)}
        />
      </Modal>
    </>
  );
}

interface IKioskGroceryOverviewProps {
  refreshEvery: number;
}

function KioskGroceryOverview({ refreshEvery }: IKioskGroceryOverviewProps) {
  const vm = useKioskGroceriesViewModel();
  if (!vm.current) {
    return (
      <p className={styles.empty}>
        No open list.{" "}
        <Link className={styles.link} to="/groceries">
          Start one
        </Link>
      </p>
    );
  }
  return (
    <>
      <GroceryListBoundary
        listId={vm.current.id}
        fallback={<KioskGroceriesFallback />}
        refreshEvery={refreshEvery}
      >
        <KioskGroceryList />
      </GroceryListBoundary>
      {vm.moreCount > 0 && (
        <Link className={styles.link} to="/groceries">
          {vm.moreCount} more open {vm.moreCount === 1 ? "list" : "lists"}
        </Link>
      )}
    </>
  );
}

interface IKioskGroceriesProps {
  refreshEvery: number;
}

/** What is left on the newest open grocery list, with a quick way to add to it. */
export function KioskGroceries({ refreshEvery }: IKioskGroceriesProps) {
  const id = useId();
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <h2 className={styles.heading} id={id}>
        Groceries
      </h2>
      <GroceryOverviewBoundary
        query=""
        fallback={<KioskGroceriesFallback />}
        refreshEvery={refreshEvery}
      >
        <KioskGroceryOverview refreshEvery={refreshEvery} />
      </GroceryOverviewBoundary>
    </section>
  );
}
