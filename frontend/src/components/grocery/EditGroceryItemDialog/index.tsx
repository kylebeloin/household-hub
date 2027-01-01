import { useId } from "react";
import type { IGroceryItem, IGroceryItemUpdate } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField, TitleField } from "../../forms/TextField";
import { Modal } from "../../overlays";
import type { IEditGroceryItemFormInputs } from "./IEditGroceryItemFormInputs";

const messages: IFormMessages = {
  failed: {
    key: "grocery-item-edit-failed",
    message: "Unable to save this item. Please try again.",
  },
  stale: {
    key: "grocery-household-changed",
    message: "Your household changed, so this item was not saved.",
  },
};

interface IEditGroceryItemFormProps {
  item: IGroceryItem;
  /** Suggested for the category field. */
  categories: string[];
  onSave: (input: IGroceryItemUpdate) => Promise<void>;
  onDone: () => void;
}

function EditGroceryItemForm({
  item,
  categories,
  onSave,
  onDone,
}: IEditGroceryItemFormProps) {
  const categoryListId = useId();
  const { values, bind } = useFormInput<IEditGroceryItemFormInputs>({
    name: item.name,
    quantity: item.quantity ?? "",
    category: item.category ?? "",
  });
  return (
    <Form
      action={() =>
        onSave({
          name: values.name.trim(),
          quantity: values.quantity.trim() || null,
          category: values.category.trim() || null,
        })
      }
      messages={messages}
      validate={() => (values.name.trim() ? null : "Enter an item.")}
      onSuccess={onDone}
      onStale={onDone}
    >
      <TitleField
        label="Item"
        autoFocus
        required
        maxLength={100}
        {...bind("name")}
      />
      <FormGroup>
        <FormRow>
          <TextField label="Quantity" maxLength={40} {...bind("quantity")} />
        </FormRow>
        <FormRow>
          <TextField
            label="Category"
            maxLength={40}
            list={categoryListId}
            {...bind("category")}
          />
        </FormRow>
      </FormGroup>
      <datalist id={categoryListId}>
        {categories.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>
      <FormMessages />
      <SubmitButton label="Save" pendingLabel="Saving…" />
    </Form>
  );
}

interface IEditGroceryItemDialogProps extends IEditGroceryItemFormProps {
  open: boolean;
}

/** Changes an item's name, quantity or category. */
export function EditGroceryItemDialog({
  open,
  ...formProps
}: IEditGroceryItemDialogProps) {
  return (
    <Modal open={open} onClose={formProps.onDone} title="Edit item">
      <EditGroceryItemForm {...formProps} />
    </Modal>
  );
}
