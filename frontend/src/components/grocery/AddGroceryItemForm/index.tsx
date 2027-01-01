import { useId, useRef } from "react";
import type { IGroceryItemInput } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField, TitleField } from "../../forms/TextField";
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

export interface IAddGroceryItemFormProps {
  /** Suggested for the category field. */
  categories: string[];
  onAdd: (input: IGroceryItemInput) => Promise<string>;
  /** Called after each successful add. */
  onAdded: (id: string) => void;
}

export function useAddGroceryItemForm({
  onAdd,
  onAdded,
}: IAddGroceryItemFormProps) {
  const addedId = useRef("");
  const { values, bind, patch } = useFormInput<IAddGroceryItemFormInputs>({
    name: "",
    quantity: "",
    category: "",
  });

  return {
    values,
    bind,
    form: {
      action: async () => {
        addedId.current = await onAdd({
          name: values.name.trim(),
          quantity: values.quantity.trim() || null,
          category: values.category.trim() || null,
        });
      },
      messages,
      validate: () => (values.name.trim() ? null : "Enter an item."),
      onSuccess: () => {
        // Keep the aisle and any fields edited since this submission started.
        patch((current) => ({
          name: current.name === values.name ? "" : current.name,
          quantity:
            current.quantity === values.quantity ? "" : current.quantity,
        }));
        onAdded(addedId.current);
      },
      // The store reloads the household, so the form can be used again straight away.
      onStale: () => {},
    },
  };
}

interface IGroceryItemDetailsProps {
  categories: string[];
  bind: ReturnType<typeof useAddGroceryItemForm>["bind"];
}

export function GroceryItemDetails({
  categories,
  bind,
}: IGroceryItemDetailsProps) {
  const categoryListId = useId();
  return (
    <>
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
    </>
  );
}

export function AddGroceryItemForm(props: IAddGroceryItemFormProps) {
  const { form, bind } = useAddGroceryItemForm(props);
  return (
    <Form {...form}>
      <TitleField
        label="Item"
        autoFocus
        required
        maxLength={100}
        {...bind("name")}
      />
      <FormGroup>
        <FormRow>
          <GroceryItemDetails categories={props.categories} bind={bind} />
        </FormRow>
      </FormGroup>
      <FormMessages />
      <SubmitButton label="Add item" pendingLabel="Adding…" />
    </Form>
  );
}
