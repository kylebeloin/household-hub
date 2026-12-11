import { useId, useState } from "react";
import { pageRefreshMs } from "../../../utils/resource";
import { TodoStatus, useTodoViewModel } from "../../../view-models/todo";
import { AddButton } from "../../actions/AddButton";
import { Modal } from "../../overlays";
import { AddTodoForm } from "../AddTodoForm";
import { TodoBoundary } from "../TodoBoundary";
import { TodoItem } from "../TodoItem";
import { TodoTabs } from "../TodoTabs";
import { TodosFallback } from "./Fallback";
import { PageTitle } from "../../navigation/PageTitle";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

function TodoWorkspace() {
  const vm = useTodoViewModel();
  const id = useId();
  const panelId = `${id}-panel`;
  const [adding, setAdding] = useState(false);

  return (
    <>
      <div className={styles.toolbar}>
        <TodoTabs
          idPrefix={id}
          panelId={panelId}
          value={vm.tab}
          onChange={vm.setTab}
        />
        <select
          className={styles.select}
          aria-label="Status"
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
      </div>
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
      <AddButton label="Add a to-do" onClick={() => setAdding(true)} />
      <Modal open={adding} title="Add a to-do" onClose={() => setAdding(false)}>
        <AddTodoForm
          members={vm.members}
          defaultAssigneeId={vm.defaultAssigneeId}
          onAdd={vm.add}
          onAdded={() => setAdding(false)}
        />
      </Modal>
    </>
  );
}

export function Todos() {
  const id = useId();
  return (
    <Card className={styles.card} aria-labelledby={id}>
      <PageTitle id={id}>To-dos</PageTitle>
      <TodoBoundary fallback={<TodosFallback />} refreshEvery={pageRefreshMs}>
        <TodoWorkspace />
      </TodoBoundary>
    </Card>
  );
}
