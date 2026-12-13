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
import { ChevronRightIcon, PlusIcon } from "../../icons";
import {
  NotificationType,
  useNotification,
  useNotifyError,
} from "../../notifications";
import { Modal } from "../../overlays";
import { KioskGroceriesFallback } from "./Fallback";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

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

function KioskGroceryList({ moreCount }: { moreCount: number }) {
  const vm = useGroceryListViewModel();
  const [expanded, setExpanded] = useState(false);
  const [adding, setAdding] = useState(false);
  const itemsId = useId();
  const toBuy = vm.groups.flatMap((group) => group.items);

  return (
    <>
      <div className={styles.summary}>
        <button
          className={styles.toggle}
          type="button"
          aria-expanded={expanded}
          aria-controls={itemsId}
          onClick={() => setExpanded(!expanded)}
        >
          Groceries
          <span className={styles.remaining}>{vm.remaining} left</span>
          <span className={styles.chevron} aria-hidden="true">
            <ChevronRightIcon />
          </span>
        </button>
        <IconButton
          label={`Add to ${vm.list.name}`}
          aria-haspopup="dialog"
          disabled={vm.disabled}
          onClick={() => setAdding(true)}
        >
          <PlusIcon />
        </IconButton>
      </div>
      <div
        className={classes(styles.contents, expanded && styles.expanded)}
        id={itemsId}
        aria-hidden={!expanded}
        inert={!expanded}
      >
        <div className={styles.contentsInner}>
          <Link className={styles.listName} to={groceryPath(vm.list.id)}>
            {vm.list.name}
          </Link>
          {toBuy.length ? (
            <ul className={styles.items} aria-label="Items left to buy">
              {toBuy.map((item) => (
                <KioskGroceryItem key={item.id} item={item} />
              ))}
            </ul>
          ) : (
            <p className={styles.empty}>Nothing left to buy.</p>
          )}
          {moreCount > 0 && (
            <Link className={styles.link} to="/groceries">
              {moreCount} more open {moreCount === 1 ? "list" : "lists"}
            </Link>
          )}
        </div>
      </div>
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
      <div className={styles.summary}>
        <span className={styles.label}>Groceries</span>
        <Link className={styles.link} to="/groceries">
          Start a list
        </Link>
      </div>
    );
  }
  return (
    <GroceryListBoundary
      listId={vm.current.id}
      fallback={<KioskGroceriesFallback />}
      refreshEvery={refreshEvery}
    >
      <KioskGroceryList moreCount={vm.moreCount} />
    </GroceryListBoundary>
  );
}

interface IKioskGroceriesProps {
  refreshEvery: number;
}

/** Quick add and an on-demand view of what is left to buy. */
export function KioskGroceries({ refreshEvery }: IKioskGroceriesProps) {
  return (
    <section className={styles.panel} aria-label="Groceries">
      <OpenGroceryListsBoundary
        fallback={<KioskGroceriesFallback />}
        refreshEvery={refreshEvery}
      >
        <KioskGroceryOverview refreshEvery={refreshEvery} />
      </OpenGroceryListsBoundary>
    </section>
  );
}
