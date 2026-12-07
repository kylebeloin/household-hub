import { useId } from "react";
import { TodoStatus, useTodoViewModel } from "../../../view-models/todo";
import { AddTodoForm } from "../AddTodoForm";
import { TodoBoundary } from "../TodoBoundary";
import { TodoItem } from "../TodoItem";
import { TodoTabs } from "../TodoTabs";
import { TodosFallback } from "./Fallback";
import { PageTitle } from "../../navigation/PageTitle";
import styles from "./styles.module.css";

function TodoWorkspace() {
  const vm = useTodoViewModel();
  const id = useId();
  const panelId = `${id}-panel`;

  return (
    <>
      <div className={styles.toolbar}>
        <TodoTabs
          idPrefix={id}
          panelId={panelId}
          value={vm.tab}
          onChange={vm.setTab}
        />
        <button
          className={styles.button}
          type="button"
          disabled={vm.isRefreshing}
          onClick={vm.refresh}
        >
          Refresh
        </button>
      </div>
      <label className={styles.statusFilter}>
        Status
        <select
          className={styles.select}
          value={vm.status}
          onChange={(event) =>
            vm.setStatus(
              event.target.value === TodoStatus.Done
                ? TodoStatus.Done
                : TodoStatus.Open,
            )
          }
        >
          <option value={TodoStatus.Open}>Open</option>
          <option value={TodoStatus.Done}>Completed today</option>
        </select>
      </label>
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${id}-${vm.tab}`}
        tabIndex={0}
      >
        {vm.items.length ? (
          <ul className={styles.list}>
            {vm.items.map((item) => (
              <TodoItem key={item.id} item={item} members={vm.members} />
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>{vm.emptyMessage}</p>
        )}
      </div>
      <h2 className={styles.subheading}>Add a to-do</h2>
      <AddTodoForm
        key={vm.tab}
        members={vm.members}
        defaultAssigneeId={vm.defaultAssigneeId}
        onAdd={vm.add}
      />
    </>
  );
}

export function Todos() {
  const id = useId();
  return (
    <section className={styles.card} aria-labelledby={id}>
      <PageTitle id={id}>To-dos</PageTitle>
      <TodoBoundary fallback={<TodosFallback />}>
        <TodoWorkspace />
      </TodoBoundary>
    </section>
  );
}
