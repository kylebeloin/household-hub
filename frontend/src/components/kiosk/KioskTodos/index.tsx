import { useId } from "react";
import {
  useHouseholdTodosViewModel,
  useTodoItemViewModel,
  type IHouseholdTodo,
} from "../../../view-models/todo";
import {
  NotificationType,
  useNotification,
  useNotifyError,
} from "../../notifications";
import { TodoBoundary } from "../../todo/TodoBoundary";
import { MemberAvatar } from "../../user/MemberAvatar";
import { KioskTodosFallback } from "./Fallback";
import styles from "./styles.module.css";

const undoMs = 8000;

/** One open to-do; ticking it off can be undone from the toast that follows. */
function KioskTodo({ item, assignee }: IHouseholdTodo) {
  const vm = useTodoItemViewModel(item);
  const notify = useNotification();
  const notifyError = useNotifyError();
  const key = `kiosk-todo-${item.id}`;

  async function complete() {
    const error = await vm.toggle();
    if (error) return notifyError(key, error);
    notify({
      type: NotificationType.Basic,
      key,
      content: { title: `${item.title} done`, body: "Tap to undo." },
      options: { duration: undoMs },
      onClick: () => {
        void vm.reopen().then((undoError) => {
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
          checked={vm.isDone}
          disabled={vm.disabled}
          onChange={() => void complete()}
        />
        <span className={styles.title}>{item.title}</span>
      </label>
      <MemberAvatar member={assignee} />
    </li>
  );
}

interface IHouseholdTodosProps {
  personId: string | null;
}

function HouseholdTodos({ personId }: IHouseholdTodosProps) {
  const vm = useHouseholdTodosViewModel(personId);
  if (!vm.items.length) return <p className={styles.empty}>All done.</p>;
  return (
    <ul className={styles.list}>
      {vm.items.map((todo) => (
        <KioskTodo key={todo.item.id} {...todo} />
      ))}
    </ul>
  );
}

interface IKioskTodosProps {
  refreshEvery: number;
  personId: string | null;
}

/** The household's open to-dos, ticked off right here. */
export function KioskTodos({ refreshEvery, personId }: IKioskTodosProps) {
  const id = useId();
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <h2 className={styles.heading} id={id}>
        To-dos
      </h2>
      <TodoBoundary
        fallback={<KioskTodosFallback />}
        refreshEvery={refreshEvery}
      >
        <HouseholdTodos personId={personId} />
      </TodoBoundary>
    </section>
  );
}
