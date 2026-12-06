import { Suspense, use } from "react";
import type { IHouseholdMember, ITodoItem } from "../../../models";
import { StaleContextError } from "../../../services/errors";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import { useNotifyError } from "../../notifications";
import { TodoItem, type TodoActions } from "../TodoItem";
import styles from "./styles.module.css";

interface ITodoListProps {
  promise: Promise<ITodoItem[]>;
  members: IHouseholdMember[];
  busy?: boolean;
  actions?: TodoActions;
  notificationKey?: string;
  emptyMessage?: string;
  onStale?: () => void;
}

function TodoRows({
  promise,
  members,
  busy,
  actions,
  emptyMessage = "No open to-dos. You're all caught up!",
}: ITodoListProps) {
  const items = use(promise);
  if (!items.length) return <p className={styles.empty}>{emptyMessage}</p>;
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <TodoItem
          key={item.id}
          item={item}
          members={members}
          busy={busy}
          actions={actions}
        />
      ))}
    </ul>
  );
}

export function TodoList({
  notificationKey = "todos-unavailable",
  onStale,
  ...props
}: ITodoListProps) {
  const notifyError = useNotifyError();
  return (
    <div className={styles.container}>
      <ErrorBoundary
        resetKeys={[props.promise]}
        onError={(error) => {
          notifyError(
            notificationKey,
            "We couldn't load your to-dos. Please try again.",
          );
          if (error instanceof StaleContextError) onStale?.();
        }}
        fallback={
          <p role="alert">Unable to load to-dos. Use Refresh to try again.</p>
        }
      >
        <Suspense fallback={<p role="status">Loading to-dos…</p>}>
          <TodoRows {...props} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
