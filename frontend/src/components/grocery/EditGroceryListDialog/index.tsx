import type { IGroceryList, IGroceryListUpdate } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField, TitleField } from "../../forms/TextField";
import { Modal } from "../../overlays";
import type { IEditGroceryListFormInputs } from "./IEditGroceryListFormInputs";

const messages: IFormMessages = {
  failed: {
    key: "grocery-list-edit-failed",
    message: "Unable to save this list. Please try again.",
  },
  stale: {
    key: "grocery-household-changed",
    message: "Your household changed, so this list was not saved.",
  },
};

interface IEditGroceryListFormProps {
  list: IGroceryList;
  onSave: (input: IGroceryListUpdate) => Promise<void>;
  onDone: () => void;
}

function EditGroceryListForm({
  list,
  onSave,
  onDone,
}: IEditGroceryListFormProps) {
  const { values, bind } = useFormInput<IEditGroceryListFormInputs>({
    name: list.name,
    tag: list.tag ?? "",
  });
  return (
    <Form
      action={() =>
        onSave({ name: values.name.trim(), tag: values.tag.trim() || null })
      }
      messages={messages}
      validate={() => (values.name.trim() ? null : "Enter a name.")}
      onSuccess={onDone}
      onStale={onDone}
    >
      <TitleField
        label="Name"
        autoFocus
        required
        maxLength={100}
        {...bind("name")}
      />
      <FormGroup>
        <FormRow>
          <TextField
            label="Tag (optional)"
            maxLength={40}
            autoCapitalize="none"
            {...bind("tag")}
          />
        </FormRow>
      </FormGroup>
      <FormMessages />
      <SubmitButton label="Save" pendingLabel="Saving…" />
    </Form>
  );
}

interface IEditGroceryListDialogProps extends IEditGroceryListFormProps {
  open: boolean;
}

/** Renames or re-tags a list, including a completed one. */
export function EditGroceryListDialog({
  open,
  ...formProps
}: IEditGroceryListDialogProps) {
  return (
    <Modal open={open} onClose={formProps.onDone} title="Edit list">
      <EditGroceryListForm {...formProps} />
    </Modal>
  );
}
