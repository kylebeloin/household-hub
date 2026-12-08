import {
  useDueChoreItemViewModel,
  type IDueChoreRow,
  type IOccurrenceCommands,
} from "../../../view-models/chore";
import {
  NotificationType,
  useNotification,
  useNotifyError,
} from "../../notifications";
import { MemberAvatar } from "../../user/MemberAvatar";
import styles from "./styles.module.css";

const undoMs = 8000;

interface IDueChoreItemProps {
  item: IDueChoreRow;
  commands: IOccurrenceCommands;
}

/** One chore due now, with Done and Skip; either can be undone from the toast that follows. */
export function DueChoreItem({ item, commands }: IDueChoreItemProps) {
  const vm = useDueChoreItemViewModel(item.id, commands);
  const notify = useNotification();
  const notifyError = useNotifyError();
  const key = `chore-${item.id}`;

  async function resolve(run: () => Promise<string | null>, verb: string) {
    const error = await run();
    if (error) {
      notifyError(key, error);
      return;
    }
    notify({
      type: NotificationType.Basic,
      key,
      content: { title: `${item.title} ${verb}`, body: "Tap to undo." },
      options: { duration: undoMs },
      onClick: () => {
        void vm.undo().then((undoError) => {
          if (undoError) notifyError(key, undoError);
        });
      },
    });
  }

  return (
    <li className={item.isOverdue ? styles.overdue : styles.item}>
      <MemberAvatar member={item.assignee} label={item.assigneeName} />
      <div className={styles.text}>
        <span className={styles.title}>{item.title}</span>
        <span className={styles.meta}>
          {item.dueLabel}
          {item.points > 0 && ` · ${item.points} pts`}
        </span>
      </div>
      <div className={styles.actions}>
        <button
          className={styles.done}
          type="button"
          disabled={vm.disabled}
          aria-label={`Done: ${item.title}`}
          onClick={() => void resolve(vm.complete, "done")}
        >
          Done
        </button>
        <button
          className={styles.skip}
          type="button"
          disabled={vm.disabled}
          aria-label={`Skip: ${item.title}`}
          onClick={() => void resolve(vm.skip, "skipped")}
        >
          Skip
        </button>
      </div>
    </li>
  );
}
