import { Suspense, useId } from "react";
import { Link } from "react-router";
import { useHousehold, useHouseholdStore } from "../../../contexts/household";
import { useUser } from "../../../contexts/user";
import {
  useMyTodosViewModel,
  useTodoViewModel,
} from "../../../view-models/useTodoViewModel";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import { useNotifyError } from "../../notifications";
import { AddTodoForm } from "../AddTodoForm";
import { TodoList } from "../TodoList";
import styles from "./styles.module.css";

interface ITodoContainerProps {
  summary?: boolean;
}

function MyTodosContent() {
  const vm = useMyTodosViewModel();
  return (
    <>
      <button
        className={styles.button}
        type="button"
        disabled={vm.isRefreshing}
        onClick={vm.refresh}
      >
        Refresh
      </button>
      <p className={styles.status} role="status">
        {vm.isRefreshing ? "Refreshing to-dos…" : ""}
      </p>
      <TodoList
        promise={vm.promise}
        members={vm.household.members}
        notificationKey="my-todos-unavailable"
        emptyMessage="You have no open to-dos."
        onStale={vm.handleStale}
      />
      <Link className={styles.link} to="/todos">
        Manage to-dos
      </Link>
    </>
  );
}

function TodoWorkspace() {
  const vm = useTodoViewModel();
  const id = useId();
  return (
    <>
      <div className={styles.toolbar}>
        <div className={styles.tabs} role="tablist" aria-label="To-do assignee">
          <button
            className={styles.tab}
            id={`${id}-mine`}
            type="button"
            role="tab"
            aria-selected={vm.tab === "mine"}
            aria-controls={`${id}-panel`}
            tabIndex={vm.tab === "mine" ? 0 : -1}
            onClick={() => vm.setTab("mine")}
            onKeyDown={(event) => {
              if (["ArrowLeft", "ArrowRight", "End"].includes(event.key)) {
                event.preventDefault();
                vm.setTab("everyone");
                document.getElementById(`${id}-everyone`)?.focus();
              }
            }}
          >
            Mine
          </button>
          <button
            className={styles.tab}
            id={`${id}-everyone`}
            type="button"
            role="tab"
            aria-selected={vm.tab === "everyone"}
            aria-controls={`${id}-panel`}
            tabIndex={vm.tab === "everyone" ? 0 : -1}
            onClick={() => vm.setTab("everyone")}
            onKeyDown={(event) => {
              if (["ArrowLeft", "ArrowRight", "Home"].includes(event.key)) {
                event.preventDefault();
                vm.setTab("mine");
                document.getElementById(`${id}-mine`)?.focus();
              }
            }}
          >
            Everyone
          </button>
        </div>
        <button
          className={styles.button}
          type="button"
          disabled={vm.busy}
          onClick={vm.refresh}
        >
          Refresh
        </button>
      </div>
      <label className={styles.statusFilter}>
        Status
        <select
          className={styles.button}
          value={vm.status}
          onChange={(event) =>
            vm.setStatus(event.target.value === "done" ? "done" : "open")
          }
        >
          <option value="open">Open</option>
          <option value="done">Completed</option>
        </select>
      </label>
      <p className={styles.status} role="status" aria-live="polite">
        {vm.message}
      </p>
      {vm.changed && (
        <Link className={styles.link} to="/household">
          Review your household
        </Link>
      )}
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-${vm.tab}`}
        tabIndex={0}
      >
        <TodoList
          promise={vm.promise}
          members={vm.household.members}
          busy={vm.busy}
          actions={vm}
          onStale={vm.handleStale}
          emptyMessage={
            vm.status === "done"
              ? "No completed to-dos."
              : vm.tab === "mine"
                ? "You have no open to-dos."
                : "Your household has no open to-dos."
          }
        />
      </div>
      <AddTodoForm
        key={vm.tab}
        members={vm.household.members}
        defaultAssignee={vm.tab === "mine" ? vm.user.id : null}
        disabled={vm.busy}
        onAdd={vm.add}
      />
    </>
  );
}

function TodoScope({ summary }: ITodoContainerProps) {
  const user = useUser();
  const household = useHousehold();
  if (!user || !household) {
    return (
      <p>
        No household yet.{" "}
        <Link className={styles.link} to="/household">
          Set up your household
        </Link>{" "}
        to share to-dos.
      </p>
    );
  }
  const key = `${user.id}:${household.id}`;
  return summary ? <MyTodosContent key={key} /> : <TodoWorkspace key={key} />;
}

export function TodoContainer({ summary = false }: ITodoContainerProps) {
  const household = useHouseholdStore();
  const notifyError = useNotifyError();
  const id = useId();
  return (
    <section className={styles.card} aria-labelledby={id}>
      {summary ? (
        <h2 className={styles.heading} id={id}>
          My to-dos
        </h2>
      ) : (
        <h1 className={styles.heading} id={id}>
          To-dos
        </h1>
      )}
      <ErrorBoundary
        resetKeys={[household.promise]}
        onError={() =>
          notifyError(
            "todos-household-unavailable",
            "We couldn't load your household. Please try again.",
          )
        }
        fallback={
          <div>
            <p role="alert">Unable to load your household.</p>
            <button
              className={styles.button}
              type="button"
              onClick={household.refresh}
              disabled={household.isRefreshing}
            >
              Try again
            </button>
          </div>
        }
      >
        <Suspense fallback={<p role="status">Loading household…</p>}>
          <TodoScope summary={summary} />
        </Suspense>
      </ErrorBoundary>
    </section>
  );
}
