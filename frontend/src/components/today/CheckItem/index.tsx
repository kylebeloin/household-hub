import { classes } from "../../../utils/styles/classes";
import {
  useCheckItemViewModel,
  type ICheckItem,
} from "../../../view-models/today";
import { CheckToggle } from "../../actions/CheckToggle";
import {
  NotificationType,
  useNotification,
  useNotifyError,
} from "../../notifications";
import listStyles from "../CheckList/styles.module.css";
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
    if (item.isChecked) return;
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
    <li className={listStyles.item}>
      <CheckToggle
        title={item.title}
        checked={vm.isChecked}
        busy={vm.disabled}
        onChange={() => void check()}
      >
        {item.metadata && (
          <span
            className={classes(
              styles.metadata,
              item.isOverdue && styles.overdue,
            )}
          >
            {item.metadata}
          </span>
        )}
      </CheckToggle>
    </li>
  );
}
