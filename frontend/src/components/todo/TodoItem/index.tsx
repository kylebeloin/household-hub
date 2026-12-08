import { useState } from "react";
import type { IHouseholdMember, ITodoItem } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { useTodoItemViewModel } from "../../../view-models/todo";
import { IconButton } from "../../actions/IconButton";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { EditIcon, TrashIcon } from "../../icons";
import { useNotifyError } from "../../notifications";
import { Popover } from "../../overlays";
import { MemberAvatar } from "../../user/MemberAvatar";
import { AssigneeSelect } from "../AssigneeSelect";
import type { ITodoItemFormInputs } from "./ITodoItemFormInputs";
import styles from "./styles.module.css";

interface ITodoItemProps {
  item: ITodoItem;
  members: IHouseholdMember[];
}

export function TodoItem({ item, members }: ITodoItemProps) {
  const vm = useTodoItemViewModel(item);
  const notifyError = useNotifyError();
  const [editing, setEditing] = useState(false);
  const [assigning, setAssigning] = useState<HTMLButtonElement | null>(null);
  const assignee =
    members.find((member) => member.id === item.assigneeUserId) ?? null;
  const assigneeName = item.assigneeUserId
    ? (assignee?.displayName ?? "Former member")
    : "Unassigned";
  const { values, bind, reset } = useFormInput<ITodoItemFormInputs>({
    title: item.title,
  });
  const renameMessages: IFormMessages = {
    failed: {
      key: `todo-rename-${item.id}`,
      message: "Unable to rename this to-do. Please try again.",
    },
  };

  async function act(run: () => Promise<string | null>) {
    const error = await run();
    if (error) notifyError(`todo-change-${item.id}`, error);
  }

  return (
    <li className={styles.item}>
      <div className={styles.row}>
        <label className={styles.title}>
          <input
            className={styles.checkbox}
            type="checkbox"
            checked={vm.isDone}
            disabled={vm.disabled}
            onChange={() => void act(vm.toggle)}
          />
          <span>{item.title}</span>
        </label>
        <div className={styles.controls}>
          <button
            className={styles.assignee}
            type="button"
            disabled={vm.disabled}
            aria-label={`Assignee for ${item.title}: ${assigneeName}`}
            aria-haspopup="dialog"
            aria-expanded={assigning !== null}
            onClick={(event) => setAssigning(event.currentTarget)}
          >
            <MemberAvatar member={assignee} emptyLabel="Unassigned" />
          </button>
          <IconButton
            label={`Edit ${item.title}`}
            disabled={vm.disabled}
            onClick={() => {
              reset({ title: item.title });
              setEditing(true);
            }}
          >
            <EditIcon />
          </IconButton>
          <IconButton
            label={`Delete ${item.title}`}
            danger
            disabled={vm.disabled}
            onClick={() => void act(vm.remove)}
          >
            <TrashIcon />
          </IconButton>
        </div>
      </div>
      <Popover
        open={assigning !== null}
        anchor={assigning}
        onClose={() => setAssigning(null)}
        title="Assign to"
      >
        <AssigneeSelect
          members={members}
          value={item.assigneeUserId}
          label={`Assignee for ${item.title}`}
          disabled={vm.disabled}
          onChange={(value) => {
            setAssigning(null);
            void act(() => vm.assign(value));
          }}
        />
      </Popover>
      {editing && (
        <Form
          action={async () => {
            const error = await vm.rename(values.title.trim());
            return error ? { error } : undefined;
          }}
          messages={renameMessages}
          validate={() => (values.title.trim() ? null : "Enter a title.")}
          onSuccess={() => setEditing(false)}
          disabled={vm.disabled}
        >
          <TextField
            label="Edit title"
            required
            maxLength={200}
            {...bind("title")}
          />
          <FormMessages />
          <div className={styles.controls}>
            <SubmitButton label="Save title" />
            <button
              className={styles.button}
              type="button"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
        </Form>
      )}
      <p className={styles.error} role="alert">
        {vm.error}
      </p>
    </li>
  );
}
