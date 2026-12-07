import type { IGroceryItem } from "../../../models";
import { useGroceryItemViewModel } from "../../../view-models/grocery";
import { useNotifyError } from "../../notifications";
import styles from "./styles.module.css";

interface IGroceryItemProps {
  item: IGroceryItem;
  /** A completed list's items are shown but cannot change. */
  readOnly: boolean;
}

export function GroceryItem({ item, readOnly }: IGroceryItemProps) {
  const vm = useGroceryItemViewModel(item);
  const notifyError = useNotifyError();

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
        <button
          className={styles.remove}
          type="button"
          disabled={vm.disabled}
          aria-label={`Remove ${item.name}`}
          onClick={() => void act(vm.remove)}
        >
          ×
        </button>
      )}
    </li>
  );
}
