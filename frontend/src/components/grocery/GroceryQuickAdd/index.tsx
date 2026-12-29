import { useId, useRef, useState } from "react";
import type { IGroceryItemInput } from "../../../models";
import { useKeyboardOverlap } from "../../../utils/viewport";
import { useFormInput } from "../../../view-models/useFormInput";
import { IconButton } from "../../actions/IconButton";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { TextField } from "../../forms/TextField";
import { PlusIcon, TagIcon } from "../../icons";
import type { IAddGroceryItemFormInputs } from "../AddGroceryItemForm/IAddGroceryItemFormInputs";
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

interface IGroceryQuickAddProps {
  /** Suggested for the category field. */
  categories: string[];
  /** Resolves to the new item's id. */
  onAdd: (input: IGroceryItemInput) => Promise<string>;
  onAdded: (id: string) => void;
}

/**
 * The add field docked under a list, above the tab bar and any keyboard. It
 * keeps focus and clears after each add, so items go in one after another.
 */
export function GroceryQuickAdd({
  categories,
  onAdd,
  onAdded,
}: IGroceryQuickAddProps) {
  const categoryListId = useId();
  const detailsId = useId();
  const dock = useRef<HTMLDivElement>(null);
  const itemInput = useRef<HTMLInputElement>(null);
  const submitted = useRef("");
  const added = useRef("");
  const [details, setDetails] = useState(false);
  const overlap = useKeyboardOverlap(dock);
  const { values, bind, patch } = useFormInput<IAddGroceryItemFormInputs>({
    name: "",
    quantity: "",
    category: "",
  });

  return (
    <div
      ref={dock}
      className={styles.dock}
      style={overlap ? { translate: `0 ${-overlap}px` } : undefined}
    >
      <Form
        keepEnabledWhilePending
        action={async () => {
          submitted.current = values.name;
          added.current = await onAdd({
            name: values.name.trim(),
            quantity: values.quantity.trim() || null,
            category: values.category.trim() || null,
          });
        }}
        messages={messages}
        validate={() => (values.name.trim() ? null : "Enter an item.")}
        // Keeps the category, since items are often added aisle by aisle, and
        // anything typed while the add was saving.
        onSuccess={() => {
          if (itemInput.current?.value === submitted.current) {
            patch({ name: "", quantity: "" });
          }
          if (dock.current?.contains(document.activeElement)) {
            itemInput.current?.focus();
          }
          onAdded(added.current);
        }}
        // The store reloads the household, so the form can be used again straight away.
        onStale={() => {}}
      >
        {details && (
          <div className={styles.details} id={detailsId}>
            <div className={styles.quantity}>
              <TextField
                label="Quantity"
                maxLength={40}
                {...bind("quantity")}
              />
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
        )}
        <div className={styles.row}>
          <IconButton
            label="Quantity and category"
            variant="quiet"
            aria-expanded={details}
            aria-controls={details ? detailsId : undefined}
            onClick={() => setDetails((open) => !open)}
          >
            <TagIcon />
          </IconButton>
          <input
            ref={itemInput}
            className={styles.input}
            aria-label="Item"
            placeholder="Add an item"
            maxLength={100}
            autoComplete="off"
            enterKeyHint="enter"
            {...bind("name")}
          />
          <IconButton
            label="Add item"
            type="submit"
            variant="primary"
            // Keeps focus, and a phone's keyboard, in the item field.
            onMouseDown={(event) => event.preventDefault()}
          >
            <PlusIcon />
          </IconButton>
        </div>
        <FormMessages />
      </Form>
    </div>
  );
}
