import { useId, useState } from "react";
import { useTodoListsStore } from "../../../contexts/todo";
import type { ITodoList } from "../../../models";
import { StaleContextError } from "../../../services/errors";
import { useSubmission } from "../../../view-models/useSubmission";
import { Button } from "../../actions/Button";
import { IconButton } from "../../actions/IconButton";
import { TextField } from "../../forms/TextField";
import { PlusIcon } from "../../icons";
import { useNotifyError } from "../../notifications";
import styles from "./styles.module.css";

interface ITodoListPickerProps {
  lists: ITodoList[];
  value: string;
  onChange: (value: string) => void;
  onCreatingChange: (creating: boolean) => void;
}

export function TodoListPicker({
  lists,
  value,
  onChange,
  onCreatingChange,
}: ITodoListPickerProps) {
  const id = useId();
  const store = useTodoListsStore();
  const notifyError = useNotifyError();
  const { isPending, submit, reset } = useSubmission<void>();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [created, setCreated] = useState<ITodoList | null>(null);
  const options =
    created && !lists.some((list) => list.id === created.id)
      ? [...lists, created]
      : lists;

  async function create() {
    if (!name.trim()) {
      setError("Enter a name.");
      return;
    }
    setError("");
    onCreatingChange(true);
    const result = await submit(() =>
      store.create({ name: name.trim() }, (list) => {
        setCreated(list);
        onChange(list.id);
      }),
    );
    onCreatingChange(false);
    if (!result) return;
    const [, failure] = result;
    if (failure) {
      const message =
        failure instanceof StaleContextError
          ? "Your household changed, so this list was not created."
          : "Unable to create this list. Check the name is not already in use and try again.";
      setError(message);
      notifyError("todo-list-create-failed", message);
      if (failure instanceof StaleContextError) reset();
      return;
    }
    setName("");
    setAdding(false);
  }

  return (
    <div className={styles.picker}>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={id}>
          List
        </label>
        <select
          className={styles.select}
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          {!options.some((list) => list.id === value) && (
            <option value={value}>List no longer available</option>
          )}
          {options.map((list) => (
            <option key={list.id} value={list.id}>
              {list.name}
            </option>
          ))}
        </select>
        {!adding && (
          <IconButton label="Create a list" onClick={() => setAdding(true)}>
            <PlusIcon />
          </IconButton>
        )}
      </div>
      {adding && (
        <>
          <TextField
            label="New list"
            aria-label="New list name"
            placeholder="List name"
            autoFocus
            maxLength={200}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing)
                return;
              event.preventDefault();
              if (!isPending) void create();
            }}
          />
          <p className={styles.error} role="alert">
            {error}
          </p>
          <div className={styles.actions}>
            <Button
              type="button"
              compact
              disabled={isPending}
              onClick={() => void create()}
            >
              {isPending ? "Creating…" : "Create list"}
            </Button>
            <Button
              type="button"
              compact
              disabled={isPending}
              onClick={() => {
                setAdding(false);
                setError("");
              }}
            >
              Cancel
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
