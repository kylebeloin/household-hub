import { useState } from "react";
import type { ITodoList } from "../../../models";
import { useTodoListManagerViewModel } from "../../../view-models/todo";
import { Button } from "../../actions/Button";
import { useNotifyError } from "../../notifications";
import { ConfirmDialog, Modal } from "../../overlays";
import { TodoListForm } from "../TodoListForm";
import styles from "./styles.module.css";

export function TodoListManager() {
  const vm = useTodoListManagerViewModel();
  const notifyError = useNotifyError();
  const [editing, setEditing] = useState<ITodoList | "new" | null>(null);
  const [removing, setRemoving] = useState<ITodoList | null>(null);
  const [deleteError, setDeleteError] = useState("");

  async function remove() {
    if (!removing) return;
    setDeleteError("");
    const error = await vm.remove(removing.id);
    if (error) {
      setDeleteError(error);
      notifyError("todo-list-delete-failed", error);
    } else {
      setRemoving(null);
    }
  }

  return (
    <>
      <ul className={styles.lists}>
        {vm.lists.map((list) => (
          <li className={styles.row} key={list.id}>
            <span>
              {list.name}
              {list.isDefault ? " (default)" : ""}
            </span>
            {!list.isDefault && (
              <div className={styles.actions}>
                <Button
                  type="button"
                  compact
                  disabled={vm.busy}
                  aria-label={`Rename ${list.name}`}
                  onClick={() => setEditing(list)}
                >
                  Rename
                </Button>
                <Button
                  type="button"
                  compact
                  variant="danger-outline"
                  disabled={vm.busy}
                  aria-label={`Delete ${list.name}`}
                  onClick={() => setRemoving(list)}
                >
                  Delete
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <Button
        type="button"
        onClick={() => setEditing("new")}
        disabled={vm.busy}
      >
        Add list
      </Button>
      <Modal
        open={editing !== null}
        title={editing === "new" ? "Add list" : "Rename list"}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <TodoListForm
            initialName={editing === "new" ? "" : editing.name}
            onSave={(input) =>
              editing === "new"
                ? vm.create(input)
                : vm.rename(editing.id, input)
            }
            onSaved={() => setEditing(null)}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={removing !== null}
        title={`Delete “${removing?.name ?? ""}”?`}
        message="All to-dos in this list will be moved to General, including completed to-dos."
        confirmLabel="Delete list"
        destructive
        pending={vm.busy}
        error={deleteError}
        onConfirm={remove}
        onCancel={() => {
          setDeleteError("");
          setRemoving(null);
        }}
      />
    </>
  );
}
