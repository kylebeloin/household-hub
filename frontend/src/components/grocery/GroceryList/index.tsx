import { useId, useState } from "react";
import { Link } from "react-router";
import { useGroceryListViewModel } from "../../../view-models/grocery";
import { useNotifyError } from "../../notifications";
import { ConfirmDialog } from "../../overlays";
import { AddGroceryItemForm } from "../AddGroceryItemForm";
import { EditGroceryListDialog } from "../EditGroceryListDialog";
import { GroceryItem } from "../GroceryItem";
import { GroceryListBoundary } from "../GroceryListBoundary";
import { GroceryListFallback } from "./Fallback";
import styles from "./styles.module.css";

const Confirm = { Complete: "complete", Delete: "delete" } as const;
type Confirm = (typeof Confirm)[keyof typeof Confirm];

interface IGroceryListWorkspaceProps {
  headingId: string;
}

function GroceryListWorkspace({ headingId }: IGroceryListWorkspaceProps) {
  const vm = useGroceryListViewModel();
  const notifyError = useNotifyError();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [dialogError, setDialogError] = useState("");
  const { list } = vm;

  async function act(run: () => Promise<string | null>) {
    const error = await run();
    if (error) notifyError(`grocery-list-${list.id}`, error);
  }

  async function confirmed(run: () => Promise<string | null>) {
    const error = await run();
    if (error) setDialogError(error);
    else setConfirm(null);
  }

  function ask(next: Confirm) {
    setDialogError("");
    setConfirm(next);
  }

  return (
    <>
      <div className={styles.header}>
        <h1 className={styles.heading} id={headingId}>
          {list.name}
        </h1>
        {list.tag && <span className={styles.tag}>{list.tag}</span>}
      </div>
      <p className={styles.status} aria-live="polite">
        {vm.status}
      </p>
      <div className={styles.actions}>
        {vm.isCompleted ? (
          <>
            <button
              className={styles.primary}
              type="button"
              disabled={vm.disabled}
              onClick={() => void act(vm.shopAgain)}
            >
              Shop again
            </button>
            <button
              className={styles.button}
              type="button"
              disabled={vm.disabled}
              onClick={() => void act(vm.reopen)}
            >
              Reopen
            </button>
          </>
        ) : (
          <button
            className={styles.primary}
            type="button"
            disabled={vm.disabled}
            onClick={() =>
              vm.remaining ? ask(Confirm.Complete) : void act(vm.complete)
            }
          >
            Complete trip
          </button>
        )}
        <button
          className={styles.button}
          type="button"
          disabled={vm.disabled}
          onClick={() => setEditing(true)}
        >
          Edit
        </button>
        <button
          className={styles.button}
          type="button"
          disabled={vm.disabled}
          onClick={() => ask(Confirm.Delete)}
        >
          Delete
        </button>
      </div>

      {vm.items.length ? (
        <ul className={styles.list}>
          {vm.items.map((item) => (
            <GroceryItem key={item.id} item={item} readOnly={vm.isCompleted} />
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>This list is empty.</p>
      )}

      {!vm.isCompleted && (
        <>
          <h2 className={styles.subheading}>Add an item</h2>
          <AddGroceryItemForm onAdd={vm.addItem} />
        </>
      )}

      <EditGroceryListDialog
        open={editing}
        list={list}
        onSave={vm.edit}
        onDone={() => setEditing(false)}
      />
      <ConfirmDialog
        open={confirm === Confirm.Complete}
        title="Complete this trip?"
        message={`${vm.remaining} ${vm.remaining === 1 ? "item isn't" : "items aren't"} checked off. The list can't be changed once it's completed, but you can reopen it.`}
        confirmLabel="Complete trip"
        pending={vm.disabled}
        error={dialogError}
        onConfirm={() => void confirmed(vm.complete)}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === Confirm.Delete}
        title="Delete this list?"
        message={`“${list.name}” and its items will be deleted.`}
        confirmLabel="Delete list"
        destructive
        pending={vm.disabled}
        error={dialogError}
        onConfirm={() => void confirmed(vm.remove)}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}

interface IGroceryListProps {
  listId: string;
}

export function GroceryList({ listId }: IGroceryListProps) {
  const id = useId();
  return (
    <section className={styles.card} aria-labelledby={id}>
      <Link className={styles.back} to="/groceries">
        All grocery lists
      </Link>
      <GroceryListBoundary listId={listId} fallback={<GroceryListFallback />}>
        <GroceryListWorkspace headingId={id} />
      </GroceryListBoundary>
    </section>
  );
}
