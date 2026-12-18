import { useState } from "react";
import type {
  IHouseholdMember,
  ITodoItem,
  ITodoList,
  ITodoUpdate,
} from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { useTodoItemViewModel } from "../../../view-models/todo";
import { Button } from "../../actions/Button";
import { CheckToggle } from "../../actions/CheckToggle";
import { IconButton } from "../../actions/IconButton";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { EditIcon, TrashIcon } from "../../icons";
import { useNotifyError } from "../../notifications";
import { Modal, Popover } from "../../overlays";
import { MemberAvatar } from "../../user/MemberAvatar";
import { AssigneeSelect } from "../AssigneeSelect";
import { TodoListPicker } from "../TodoListPicker";
import type { ITodoItemFormInputs } from "./ITodoItemFormInputs";
import styles from "./styles.module.css";

interface ITodoItemProps {
  item: ITodoItem;
  members: IHouseholdMember[];
  lists: ITodoList[];
}

export function TodoItem({ item, members, lists }: ITodoItemProps) {
  const vm = useTodoItemViewModel(item);
  const notifyError = useNotifyError();
  const [editing, setEditing] = useState(false);
  const [creatingList, setCreatingList] = useState(false);
  const [original, setOriginal] = useState<ITodoItemFormInputs>({
    title: item.title,
    listId: item.listId,
  });
  const [assigning, setAssigning] = useState<HTMLButtonElement | null>(null);
  const assignee =
    members.find((member) => member.id === item.assigneeUserId) ?? null;
  const assigneeName = item.assigneeUserId
    ? (assignee?.displayName ?? "Former member")
    : "Unassigned";
  const { values, bind, set, reset } = useFormInput<ITodoItemFormInputs>({
    title: item.title,
    listId: item.listId,
  });
  const renameMessages: IFormMessages = {
    failed: {
      key: `todo-rename-${item.id}`,
      message: "Unable to edit this to-do. Please try again.",
    },
  };

  async function act(run: () => Promise<string | null>) {
    const error = await run();
    if (error) notifyError(`todo-change-${item.id}`, error);
  }

  return (
    <li className={styles.item}>
      <div className={styles.row}>
        <CheckToggle
          title={item.title}
          checked={vm.isDone}
          disabled={vm.disabled}
          onChange={() => void act(vm.toggle)}
        />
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
              const initial = { title: item.title, listId: item.listId };
              setOriginal(initial);
              reset(initial);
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
      <Modal
        open={editing}
        title="Edit to-do"
        onClose={() => setEditing(false)}
      >
        <Form
          action={async () => {
            const input: ITodoUpdate = {};
            const title = values.title.trim();
            if (title !== original.title) input.title = title;
            if (values.listId !== original.listId) input.listId = values.listId;
            if (Object.keys(input).length === 0) return;
            const error = await vm.edit(input);
            return error ? { error } : undefined;
          }}
          messages={renameMessages}
          validate={() => (values.title.trim() ? null : "Enter a title.")}
          onSuccess={() => setEditing(false)}
          disabled={vm.disabled || creatingList}
        >
          <TextField
            label="Edit title"
            required
            maxLength={200}
            {...bind("title")}
          />
          <TodoListPicker
            lists={lists}
            value={values.listId}
            onChange={(value) => set("listId", value)}
            onCreatingChange={setCreatingList}
          />
          <FormMessages />
          <div className={styles.controls}>
            <SubmitButton label="Save changes" />
            <Button compact type="button" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </Form>
      </Modal>
      <p className={styles.error} role="alert">
        {vm.error}
      </p>
    </li>
  );
}
