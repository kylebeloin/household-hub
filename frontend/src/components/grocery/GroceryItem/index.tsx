import { useState } from "react";
import type { IGroceryItem } from "../../../models";
import { useGroceryItemViewModel } from "../../../view-models/grocery";
import { IconButton } from "../../actions/IconButton";
import { EditIcon, TrashIcon } from "../../icons";
import { useNotifyError } from "../../notifications";
import { EditGroceryItemDialog } from "../EditGroceryItemDialog";
import styles from "./styles.module.css";

interface IGroceryItemProps {
  item: IGroceryItem;
  /** A completed list's items are shown but cannot change. */
  readOnly: boolean;
  /** Suggested when editing the category. */
  categories: string[];
}

export function GroceryItem({ item, readOnly, categories }: IGroceryItemProps) {
  const vm = useGroceryItemViewModel(item);
  const notifyError = useNotifyError();
  const [editing, setEditing] = useState(false);

  async function act(run: () => Promise<string | null>) {
    const error = await run();
    if (error) notifyError(`grocery-item-${item.id}`, error);
  }

  return (
    <li className={styles.item}>
      <label className={styles.label}>
        <input
          className={styles.checkbox}
          type="checkbox"
          checked={vm.isChecked}
          disabled={readOnly || vm.disabled}
          onChange={() => void act(vm.toggle)}
        />
        <span className={vm.isChecked ? styles.checkedName : styles.name}>
          {item.name}
        </span>
        {item.quantity && (
          <span className={styles.quantity}>{item.quantity}</span>
        )}
      </label>
      {!readOnly && (
        <div className={styles.controls}>
          <IconButton
            label={`Edit ${item.name}`}
            disabled={vm.disabled}
            onClick={() => setEditing(true)}
          >
            <EditIcon />
          </IconButton>
          <IconButton
            label={`Remove ${item.name}`}
            danger
            disabled={vm.disabled}
            onClick={() => void act(vm.remove)}
          >
            <TrashIcon />
          </IconButton>
          <EditGroceryItemDialog
            open={editing}
            item={item}
            categories={categories}
            onSave={vm.edit}
            onDone={() => setEditing(false)}
          />
        </div>
      )}
    </li>
  );
}
