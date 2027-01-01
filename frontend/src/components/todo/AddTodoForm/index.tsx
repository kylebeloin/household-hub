import { useState } from "react";
import type { IHouseholdMember, ITodoInput, ITodoList } from "../../../models";
import {
  deadlineError,
  deadlineInstant,
  noDeadline,
} from "../../../view-models/todo";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TitleField } from "../../forms/TextField";
import { UsersIcon } from "../../icons";
import { AssigneeSelect } from "../AssigneeSelect";
import { DeadlineFields } from "../DeadlineFields";
import { TodoListPicker } from "../TodoListPicker";
import type { IAddTodoFormInputs } from "./IAddTodoFormInputs";

const messages: IFormMessages = {
  success: "To-do added.",
  failed: {
    key: "todo-add-failed",
    message: "Unable to add this to-do. Please try again.",
  },
  stale: {
    key: "todo-household-changed",
    message: "Your household changed, so this to-do was not added.",
  },
};

interface IAddTodoFormProps {
  members: IHouseholdMember[];
  defaultAssigneeId: string | null;
  defaultListId: string;
  lists: ITodoList[];
  timeZone: string;
  onAdd: (input: ITodoInput) => Promise<void>;
  /** Called after a successful add. */
  onAdded?: () => void;
}

export function AddTodoForm({
  members,
  defaultAssigneeId,
  defaultListId,
  lists,
  timeZone,
  onAdd,
  onAdded,
}: IAddTodoFormProps) {
  const [creatingList, setCreatingList] = useState(false);
  const { values, bind, set, patch, reset } = useFormInput<IAddTodoFormInputs>({
    title: "",
    listId: defaultListId,
    assigneeUserId: defaultAssigneeId,
    ...noDeadline,
  });

  return (
    <Form
      action={() =>
        onAdd({
          title: values.title.trim(),
          listId: values.listId,
          assigneeUserId: values.assigneeUserId,
          dueAt: deadlineInstant(values, timeZone),
        })
      }
      messages={messages}
      disabled={creatingList}
      validate={() => {
        if (!values.title.trim()) return "Enter a title.";
        if (!lists.some((list) => list.id === values.listId))
          return "Select an available list.";
        return deadlineError(values);
      }}
      onSuccess={() => {
        reset();
        onAdded?.();
      }}
      // The store reloads the household, so the form can be used again straight away.
      onStale={() => {}}
    >
      <TitleField
        label="Title"
        placeholder="To-do title"
        autoFocus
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
        <FormRow icon={<UsersIcon />}>
          <AssigneeSelect
            members={members}
            value={values.assigneeUserId}
            onChange={(value) => set("assigneeUserId", value)}
          />
        </FormRow>
      </FormGroup>
      <FormGroup>
        <FormRow>
          <DeadlineFields
            date={values.date}
            time={values.time}
            onChange={patch}
          />
        </FormRow>
      </FormGroup>
      <FormMessages />
      <SubmitButton label="Add to-do" pendingLabel="Adding…" />
    </Form>
  );
}
