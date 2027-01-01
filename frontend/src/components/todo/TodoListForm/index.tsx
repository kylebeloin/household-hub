import type { ITodoListInput } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TitleField } from "../../forms/TextField";
import type { ITodoListFormInputs } from "./ITodoListFormInputs";

interface ITodoListFormProps {
  initialName: string;
  onSave: (input: ITodoListInput) => Promise<void>;
  onSaved: () => void;
}

const messages: IFormMessages = {
  failed: {
    key: "todo-list-save-failed",
    message:
      "Unable to save this list. Check the name is not already in use and try again.",
  },
  stale: {
    key: "todo-list-household-changed",
    message: "Your household changed, so this list was not saved.",
  },
};

export function TodoListForm({
  initialName,
  onSave,
  onSaved,
}: ITodoListFormProps) {
  const { values, bind } = useFormInput<ITodoListFormInputs>({
    name: initialName,
  });
  return (
    <Form
      action={() => onSave({ name: values.name.trim() })}
      messages={messages}
      validate={() => (values.name.trim() ? null : "Enter a name.")}
      onSuccess={onSaved}
      onStale={() => {}}
    >
      <TitleField
        label="List name"
        autoFocus
        required
        maxLength={200}
        {...bind("name")}
      />
      <FormMessages />
      <SubmitButton label="Save list" pendingLabel="Saving…" />
    </Form>
  );
}
