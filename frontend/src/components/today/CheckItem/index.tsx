import {
  useCheckItemViewModel,
  type ICheckItem,
} from "../../../view-models/today";
import {
  NotificationType,
  useNotification,
  useNotifyError,
} from "../../notifications";
import styles from "./styles.module.css";

const undoMs = 8000;

interface ICheckItemProps {
  item: ICheckItem;
}

/** One row to tick off, the same for every kind of item; an undo toast follows. */
export function CheckItem({ item }: ICheckItemProps) {
  const vm = useCheckItemViewModel(item);
  const notify = useNotification();
  const notifyError = useNotifyError();
  const key = `check-${item.key}`;

  async function check() {
    const error = await vm.check();
    if (error) return notifyError(key, error);
    notify({
      type: NotificationType.Basic,
      key,
      content: { title: `${item.title} done`, body: "Tap to undo." },
      options: { duration: undoMs },
      onClick: () => {
        void vm.undo().then((undoError) => {
          if (undoError) notifyError(key, undoError);
        });
      },
    });
  }

  return (
    <li className={styles.item}>
      <label className={styles.label}>
        <input
          className={styles.checkbox}
          type="checkbox"
          checked={vm.isChecked}
          disabled={vm.disabled}
          onChange={() => void check()}
        />
        <span className={vm.isChecked ? styles.done : styles.title}>
          {item.title}
        </span>
      </label>
    </li>
  );
}
