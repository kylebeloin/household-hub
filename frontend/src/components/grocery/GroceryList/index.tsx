import { useEffect, useId, useState } from "react";
import { Link } from "react-router";
import type { IGroceryItem } from "../../../models";
import { useGroceryListViewModel } from "../../../view-models/grocery";
import { Button } from "../../actions/Button";
import { IconButton } from "../../actions/IconButton";
import { EditIcon, TrashIcon } from "../../icons";
import { useNotifyError } from "../../notifications";
import { ConfirmDialog } from "../../overlays";
import { EditGroceryListDialog } from "../EditGroceryListDialog";
import { GroceryItem } from "../GroceryItem";
import { GroceryListBoundary } from "../GroceryListBoundary";
import { GroceryQuickAdd } from "../GroceryQuickAdd";
import { GroceryListFallback } from "./Fallback";
import { PageTitle } from "../../navigation/PageTitle";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

/** How long a just-added row stays highlighted. */
const highlightMs = 2000;

const Confirm = { Complete: "complete", Delete: "delete" } as const;
type Confirm = (typeof Confirm)[keyof typeof Confirm];

interface IGroceryItemGroupProps {
  /** `null` shows the items without a heading. */
  title: string | null;
  items: IGroceryItem[];
  readOnly: boolean;
  categories: string[];
  highlightedId: string | null;
}

function GroceryItemGroup({
  title,
  items,
  readOnly,
  categories,
  highlightedId,
}: IGroceryItemGroupProps) {
  const id = useId();
  return (
    <section aria-labelledby={title ? id : undefined}>
      {title && (
        <h2 className={styles.groupHeading} id={id}>
          {title}
        </h2>
      )}
      <ul className={styles.list}>
        {items.map((item) => (
          <GroceryItem
            key={item.id}
            item={item}
            readOnly={readOnly}
            categories={categories}
            highlighted={item.id === highlightedId}
          />
        ))}
      </ul>
    </section>
  );
}

interface IGroceryListWorkspaceProps {
  headingId: string;
}

function GroceryListWorkspace({ headingId }: IGroceryListWorkspaceProps) {
  const vm = useGroceryListViewModel();
  const notifyError = useNotifyError();
  const [editing, setEditing] = useState(false);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [dialogError, setDialogError] = useState("");
  const { list } = vm;
  const highlightedId = list.items.some((item) => item.id === addedId)
    ? addedId
    : null;

  useEffect(() => {
    if (!highlightedId) return;
    const timer = setTimeout(() => setAddedId(null), highlightMs);
    return () => clearTimeout(timer);
  }, [highlightedId]);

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
        <PageTitle id={headingId}>{list.name}</PageTitle>
        {list.tag && <span className={styles.tag}>{list.tag}</span>}
        <p className={styles.status} aria-live="polite">
          {vm.status}
        </p>
      </div>
      <div className={styles.actions}>
        {vm.isCompleted ? (
          <>
            <Button
              variant="primary"
              type="button"
              disabled={vm.disabled}
              onClick={() => void act(vm.shopAgain)}
            >
              Shop again
            </Button>
            <Button
              type="button"
              disabled={vm.disabled}
              onClick={() => void act(vm.reopen)}
            >
              Reopen
            </Button>
          </>
        ) : (
          <Button
            variant="primary"
            type="button"
            disabled={vm.disabled}
            onClick={() =>
              vm.remaining ? ask(Confirm.Complete) : void act(vm.complete)
            }
          >
            Complete trip
          </Button>
        )}
        <span className={styles.end}>
          <IconButton
            label="Edit list"
            disabled={vm.disabled}
            onClick={() => setEditing(true)}
          >
            <EditIcon />
          </IconButton>
          <IconButton
            label="Delete list"
            danger
            disabled={vm.disabled}
            onClick={() => ask(Confirm.Delete)}
          >
            <TrashIcon />
          </IconButton>
        </span>
      </div>

      {vm.isEmpty && <p className={styles.empty}>This list is empty.</p>}
      {vm.groups.map((group) => (
        <GroceryItemGroup
          key={group.category ?? ""}
          title={vm.groups.length > 1 ? (group.category ?? "Other") : null}
          items={group.items}
          readOnly={vm.isCompleted}
          categories={vm.categories}
          highlightedId={highlightedId}
        />
      ))}
      {vm.checked.length > 0 && (
        <GroceryItemGroup
          title="Checked"
          items={vm.checked}
          readOnly={vm.isCompleted}
          categories={vm.categories}
          highlightedId={highlightedId}
        />
      )}

      {!vm.isCompleted && (
        <GroceryQuickAdd
          categories={vm.categories}
          onAdd={vm.addItem}
          onAdded={setAddedId}
        />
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
    <Card animateHeight className={styles.card} aria-labelledby={id}>
      <Link className={styles.back} to="/groceries">
        All grocery lists
      </Link>
      <GroceryListBoundary listId={listId} fallback={<GroceryListFallback />}>
        <GroceryListWorkspace headingId={id} />
      </GroceryListBoundary>
    </Card>
  );
}
