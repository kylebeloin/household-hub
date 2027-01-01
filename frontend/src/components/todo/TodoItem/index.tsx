import { useState } from "react";
import { classes } from "../../../utils/styles/classes";
import type {
  IHouseholdMember,
  ITodoItem,
  ITodoList,
  ITodoUpdate,
} from "../../../models";
import { useConfirmAction } from "../../../view-models/useConfirmAction";
import { useFormInput } from "../../../view-models/useFormInput";
import {
  deadlineDraft,
  deadlineError,
  deadlineInstant,
  noDeadline,
  useTodoItemViewModel,
} from "../../../view-models/todo";
import { Button } from "../../actions/Button";
import { CheckToggle } from "../../actions/CheckToggle";
import { RowMenu } from "../../actions/RowMenu";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { ClockIcon, EditIcon, TrashIcon, UsersIcon } from "../../icons";
import { useNotifyError } from "../../notifications";
import { ConfirmDialog, Modal, Popover } from "../../overlays";
import { MemberAvatar } from "../../user/MemberAvatar";
import { AssigneeSelect } from "../AssigneeSelect";
import { DeadlineFields } from "../DeadlineFields";
import { TodoListPicker } from "../TodoListPicker";
import type { ITodoItemFormInputs } from "./ITodoItemFormInputs";
import styles from "./styles.module.css";

interface ITodoItemProps {
  item: ITodoItem;
  members: IHouseholdMember[];
  lists: ITodoList[];
  timeZone: string;
  deadline: { label: string | null; isOverdue: boolean };
}

export function TodoItem({
  item,
  members,
  lists,
  timeZone,
  deadline,
}: ITodoItemProps) {
  const vm = useTodoItemViewModel(item);
  const notifyError = useNotifyError();
  const [editing, setEditing] = useState(false);
  const [creatingList, setCreatingList] = useState(false);
  const fieldsOf = (todo: ITodoItem): ITodoItemFormInputs => ({
    title: todo.title,
    listId: todo.listId,
    ...deadlineDraft(todo.dueAt, timeZone),
  });
  const [original, setOriginal] = useState(() => fieldsOf(item));
  const [assigning, setAssigning] = useState<HTMLButtonElement | null>(null);
  const removal = useConfirmAction(vm.remove);
  const assignee =
    members.find((member) => member.id === item.assigneeUserId) ?? null;
  const assigneeName = item.assigneeUserId
    ? (assignee?.displayName ?? "Former member")
    : "Unassigned";
  const { values, bind, set, patch, reset } = useFormInput<ITodoItemFormInputs>(
    fieldsOf(item),
  );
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

  function startEditing() {
    const initial = fieldsOf(item);
    setOriginal(initial);
    reset(initial);
    setEditing(true);
  }

  return (
    <li className={styles.item}>
      <div className={styles.row}>
        <CheckToggle
          title={item.title}
          checked={vm.isDone}
          disabled={vm.disabled}
          onChange={() => void act(vm.toggle)}
          onOpen={startEditing}
        >
          {deadline.label && (
            <span
              className={classes(
                styles.deadline,
                deadline.isOverdue && styles.overdue,
              )}
            >
              {deadline.label}
            </span>
          )}
        </CheckToggle>
        <div className={styles.controls}>
          <MemberAvatar
            member={assignee}
            label={`Assignee for ${item.title}: ${assigneeName}`}
          />
          <RowMenu
            title={item.title}
            disabled={vm.disabled}
            actions={[
              { label: "Edit", icon: <EditIcon />, onSelect: startEditing },
              { label: "Assign", icon: <UsersIcon />, onSelect: setAssigning },
              {
                label: "Delete",
                icon: <TrashIcon />,
                danger: true,
                onSelect: removal.ask,
              },
            ]}
          />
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
            if (values.date !== original.date || values.time !== original.time)
              input.dueAt = deadlineInstant(values, timeZone);
            if (Object.keys(input).length === 0) return;
            const error = await vm.edit(input);
            return error ? { error } : undefined;
          }}
          messages={renameMessages}
          validate={() =>
            values.title.trim() ? deadlineError(values) : "Enter a title."
          }
          onSuccess={() => setEditing(false)}
          disabled={vm.disabled || creatingList}
        >
          <TextField
            label="Edit title"
            required
            maxLength={200}
            {...bind("title")}
          />
          <FormGroup>
            <FormRow>
              <TodoListPicker
                lists={lists}
                value={values.listId}
                onChange={(value) => set("listId", value)}
                onCreatingChange={setCreatingList}
              />
            </FormRow>
          </FormGroup>
          <FormGroup>
            <FormRow icon={<ClockIcon />}>
              <DeadlineFields
                date={bind("date")}
                time={bind("time")}
                onClear={() => patch(noDeadline)}
              />
            </FormRow>
          </FormGroup>
          <FormMessages />
          <div className={styles.controls}>
            <SubmitButton label="Save changes" />
            <Button compact type="button" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </Form>
      </Modal>
      <ConfirmDialog
        {...removal.dialog}
        title="Delete this to-do?"
        message={`“${item.title}” will be deleted.`}
        confirmLabel="Delete to-do"
        destructive
        pending={vm.disabled}
      />
      <p className={styles.error} role="alert">
        {vm.error}
      </p>
    </li>
  );
}
