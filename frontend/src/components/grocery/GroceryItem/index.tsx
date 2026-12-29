import { useEffect, useRef, useState } from "react";
import type { IGroceryItem } from "../../../models";
import { useGroceryItemViewModel } from "../../../view-models/grocery";
import { CheckToggle } from "../../actions/CheckToggle";
import { RowMenu } from "../../actions/RowMenu";
import { EditIcon, TrashIcon } from "../../icons";
import { useNotifyError } from "../../notifications";
import { ConfirmDialog } from "../../overlays";
import { EditGroceryItemDialog } from "../EditGroceryItemDialog";
import styles from "./styles.module.css";

interface IGroceryItemProps {
  item: IGroceryItem;
  /** A completed list's items are shown but cannot change. */
  readOnly: boolean;
  /** Suggested when editing the category. */
  categories: string[];
  /** Just added: briefly highlighted and scrolled into view. */
  highlighted?: boolean;
}

export function GroceryItem({
  item,
  readOnly,
  categories,
  highlighted = false,
}: IGroceryItemProps) {
  const vm = useGroceryItemViewModel(item);
  const notifyError = useNotifyError();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const row = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (highlighted) row.current?.scrollIntoView({ block: "nearest" });
  }, [highlighted]);

  async function act(run: () => Promise<string | null>) {
    const error = await run();
    if (error) notifyError(`grocery-item-${item.id}`, error);
  }

  return (
    <li ref={row} className={highlighted ? styles.added : styles.item}>
      <CheckToggle
        title={item.name}
        checked={vm.isChecked}
        disabled={readOnly || vm.disabled}
        onChange={() => void act(vm.toggle)}
        onOpen={readOnly ? undefined : () => setEditing(true)}
      >
        {item.quantity && (
          <>
            {" "}
            <span className={styles.quantity}>{item.quantity}</span>
          </>
        )}
      </CheckToggle>
      {!readOnly && (
        <div className={styles.controls}>
          <RowMenu
            title={item.name}
            disabled={vm.disabled}
            actions={[
              {
                label: "Edit",
                icon: <EditIcon />,
                onSelect: () => setEditing(true),
              },
              {
                label: "Remove",
                icon: <TrashIcon />,
                danger: true,
                onSelect: () => {
                  setRemoveError("");
                  setRemoving(true);
                },
              },
            ]}
          />
          <EditGroceryItemDialog
            open={editing}
            item={item}
            categories={categories}
            onSave={vm.edit}
            onDone={() => setEditing(false)}
          />
          <ConfirmDialog
            open={removing}
            title="Remove this item?"
            message={`“${item.name}” will be removed from the list.`}
            confirmLabel="Remove item"
            destructive
            pending={vm.disabled}
            error={removeError}
            onConfirm={() => {
              void vm.remove().then((error) => {
                if (error) setRemoveError(error);
                else setRemoving(false);
              });
            }}
            onCancel={() => setRemoving(false)}
          />
        </div>
      )}
    </li>
  );
}
