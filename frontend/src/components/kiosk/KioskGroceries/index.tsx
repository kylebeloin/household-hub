import { useId, useState } from "react";
import { Link } from "react-router";
import type { IGroceryItem } from "../../../models";
import {
  groceryPath,
  useGroceryItemViewModel,
  useGroceryListViewModel,
  useKioskGroceriesViewModel,
} from "../../../view-models/grocery";
import { IconButton } from "../../actions/IconButton";
import { AddGroceryItemForm } from "../../grocery/AddGroceryItemForm";
import { GroceryListBoundary } from "../../grocery/GroceryListBoundary";
import { OpenGroceryListsBoundary } from "../../grocery/OpenGroceryListsBoundary";
import { PlusIcon } from "../../icons";
import {
  NotificationType,
  useNotification,
  useNotifyError,
} from "../../notifications";
import { Modal } from "../../overlays";
import { KioskGroceriesFallback } from "./Fallback";
import styles from "./styles.module.css";

/** Items shown before "+N more". */
const itemLimit = 12;
const undoMs = 8000;

/** One item still to buy; tapping it checks it off, with an undo toast. */
function KioskGroceryItem({ item }: { item: IGroceryItem }) {
  const vm = useGroceryItemViewModel(item);
  const notify = useNotification();
  const notifyError = useNotifyError();
  const key = `kiosk-grocery-${item.id}`;

  async function check() {
    const error = await vm.toggle();
    if (error) return notifyError(key, error);
    notify({
      type: NotificationType.Basic,
      key,
      content: { title: `${item.name} checked off`, body: "Tap to undo." },
      options: { duration: undoMs },
      onClick: () => {
        void vm.uncheck().then((undoError) => {
          if (undoError) notifyError(key, undoError);
        });
      },
    });
  }

  return (
    <li>
      <button
        className={styles.item}
        type="button"
        disabled={vm.disabled}
        aria-label={`Check off ${item.name}${item.quantity ? `, ${item.quantity}` : ""}`}
        onClick={() => void check()}
      >
        {item.name}
        {item.quantity && (
          <span className={styles.quantity}> · {item.quantity}</span>
        )}
      </button>
    </li>
  );
}

function KioskGroceryList() {
  const vm = useGroceryListViewModel();
  const [adding, setAdding] = useState(false);
  const toBuy = vm.groups.flatMap((group) => group.items);
  const hiddenCount = toBuy.length - itemLimit;

  return (
    <>
      <div className={styles.summary}>
        <Link className={styles.listName} to={groceryPath(vm.list.id)}>
          {vm.list.name}
        </Link>
        <span className={styles.remaining}>{vm.remaining} left</span>
        <IconButton
          label={`Add to ${vm.list.name}`}
          disabled={vm.disabled}
          onClick={() => setAdding(true)}
        >
          <PlusIcon />
        </IconButton>
      </div>
      {toBuy.length ? (
        <ul className={styles.items}>
          {toBuy.slice(0, itemLimit).map((item) => (
            <KioskGroceryItem key={item.id} item={item} />
          ))}
          {hiddenCount > 0 && (
            <li>
              <Link className={styles.more} to={groceryPath(vm.list.id)}>
                +{hiddenCount} more
              </Link>
            </li>
          )}
        </ul>
      ) : (
        <p className={styles.empty}>Nothing left to buy.</p>
      )}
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
      <OpenGroceryListsBoundary
        fallback={<KioskGroceriesFallback />}
        refreshEvery={refreshEvery}
      >
        <KioskGroceryOverview refreshEvery={refreshEvery} />
      </OpenGroceryListsBoundary>
    </section>
  );
}
