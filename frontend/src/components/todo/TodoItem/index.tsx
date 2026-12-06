import { useState } from "react";
import type { IHouseholdMember, ITodoItem } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { useSubmission } from "../../../view-models/useSubmission";
import type { TodoViewModel } from "../../../view-models/useTodoViewModel";
import { Form } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { useNotifyError } from "../../notifications";
import { AssigneeSelect } from "../AssigneeSelect";
import styles from "./styles.module.css";

export type TodoActions = Pick<
  TodoViewModel,
  "toggle" | "assign" | "edit" | "remove"
>;

interface ITodoItemProps {
  item: ITodoItem;
  members: IHouseholdMember[];
  busy?: boolean;
  actions?: TodoActions;
}

export function TodoItem({
  item,
  members,
  busy = false,
  actions,
}: ITodoItemProps) {
  const [editing, setEditing] = useState(false);
  const input = useFormInput({ title: item.title });
  const submission = useSubmission<void>();
  const notifyError = useNotifyError();
  const disabled = busy || submission.isPending || submission.isStale;
  const assignee = item.assigneeUserId
    ? (members.find((member) => member.id === item.assigneeUserId)
        ?.displayName ?? "Former member")
    : "Unassigned";
  const error =
    submission.state.status === "failed"
      ? "Unable to change this to-do. Please try again."
      : submission.isStale
        ? "Your household changed. Your change was not saved."
        : "";

  async function act(work: () => Promise<void>) {
    if (disabled) return;
    const result = await submission.submit(work);
    if (result?.[1]) {
      notifyError(
        `todo-change-${item.id}`,
        "We couldn't change your to-do. Please try again.",
      );
    }
  }

  return (
    <li className={styles.item}>
      <div className={styles.row}>
        {actions ? (
          <label className={styles.title}>
            <input
              className={styles.checkbox}
              type="checkbox"
              checked={item.completedAt !== null}
              disabled={disabled}
              onChange={() => void act(() => actions.toggle(item))}
            />
            <span>{item.title}</span>
          </label>
        ) : (
          <span className={styles.title}>{item.title}</span>
        )}
        {actions && (
          <div className={styles.controls}>
            <button
              className={styles.button}
              type="button"
              disabled={disabled}
              aria-label={`Edit ${item.title}`}
              onClick={() => {
                input.reset({ title: item.title });
                setEditing(true);
              }}
            >
              Edit
            </button>
            <button
              className={styles.button}
              type="button"
              disabled={disabled}
              aria-label={`Delete ${item.title}`}
              onClick={() => void act(() => actions.remove(item))}
            >
              Delete
            </button>
          </div>
        )}
      </div>
      {actions ? (
        <AssigneeSelect
          members={members}
          value={item.assigneeUserId}
          label={`Assignee for ${item.title}`}
          disabled={disabled}
          onChange={(value) => void act(() => actions.assign(item, value))}
        />
      ) : (
        <span className={styles.assignee}>{assignee}</span>
      )}
      {editing && actions && (
        <Form
          action={() => actions.edit(item, input.values.title.trim())}
          messages={{
            failed: {
              key: `todo-edit-${item.id}`,
              message: "Unable to edit this to-do.",
            },
            success: "To-do updated.",
          }}
          validate={() => (input.values.title.trim() ? null : "Enter a title.")}
          onSuccess={() => setEditing(false)}
          disabled={disabled}
        >
          <TextField
            label="Edit title"
            required
            maxLength={200}
            {...input.bind("title")}
          />
          <FormMessages />
          <div className={styles.controls}>
            <SubmitButton label="Save title" />
            <button
              className={styles.button}
              type="button"
              disabled={disabled}
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
        </Form>
      )}
      <p className={styles.error} role="alert">
        {error}
      </p>
    </li>
  );
}
