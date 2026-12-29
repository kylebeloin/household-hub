import { useId } from "react";
import type { IGroceryItemInput } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import type { IAddGroceryItemFormInputs } from "./IAddGroceryItemFormInputs";
import styles from "./styles.module.css";

const messages: IFormMessages = {
  failed: {
    key: "grocery-item-add-failed",
    message: "Unable to add this item. Please try again.",
  },
  stale: {
    key: "grocery-household-changed",
    message: "Your household changed, so this item was not added.",
  },
};

interface IAddGroceryItemFormProps {
  /** Suggested for the category field. */
  categories: string[];
  onAdd: (input: IGroceryItemInput) => Promise<unknown>;
  /** Called after each successful add. */
  onAdded?: () => void;
}

export function AddGroceryItemForm({
  categories,
  onAdd,
  onAdded,
}: IAddGroceryItemFormProps) {
  const categoryListId = useId();
  const { values, bind, patch } = useFormInput<IAddGroceryItemFormInputs>({
    name: "",
    quantity: "",
    category: "",
  });

  return (
    <Form
      action={async () => {
        await onAdd({
          name: values.name.trim(),
          quantity: values.quantity.trim() || null,
          category: values.category.trim() || null,
        });
      }}
      messages={messages}
      validate={() => (values.name.trim() ? null : "Enter an item.")}
      // Keeps the category, since items are often added aisle by aisle.
      onSuccess={() => {
        patch({ name: "", quantity: "" });
        onAdded?.();
      }}
      // The store reloads the household, so the form can be used again straight away.
      onStale={() => {}}
    >
      <div className={styles.fields}>
        <div className={styles.name}>
          <TextField label="Item" required maxLength={100} {...bind("name")} />
        </div>
        <div className={styles.quantity}>
          <TextField label="Quantity" maxLength={40} {...bind("quantity")} />
        </div>
        <div className={styles.category}>
          <TextField
            label="Category"
            maxLength={40}
            list={categoryListId}
            {...bind("category")}
          />
          <datalist id={categoryListId}>
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </div>
      </div>
      <FormMessages />
      <SubmitButton label="Add item" pendingLabel="Adding…" />
    </Form>
  );
}
