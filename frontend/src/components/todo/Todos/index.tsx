import { useId, useState } from "react";
import {
  HouseholdResourceProvider,
  useResourceValue,
} from "../../../contexts/household";
import { todoLists } from "../../../contexts/todo";
import { pageRefreshMs } from "../../../utils/resource";
import { TodoStatus, useTodoViewModel } from "../../../view-models/todo";
import { AddButton } from "../../actions/AddButton";
import { Button } from "../../actions/Button";
import { PageCard } from "../../content/PageCard";
import { HouseholdResourceLoadBoundary } from "../../household/HouseholdResourceLoadBoundary";
import { Modal } from "../../overlays";
import { AddTodoForm } from "../AddTodoForm";
import { TodoBoundary } from "../TodoBoundary";
import { TodoItem } from "../TodoItem";
import { TodoListManager } from "../TodoListManager";
import { TodoTabs } from "../TodoTabs";
import { TodosFallback } from "./Fallback";
import styles from "./styles.module.css";

function TodoWorkspace() {
  const vm = useTodoViewModel();
  const lists = useResourceValue(todoLists);
  const defaultList = lists.find((list) => list.isDefault);
  if (!defaultList) throw new Error("The household has no default to-do list");
  const id = useId();
  const panelId = `${id}-panel`;
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState(false);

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
      <Button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setManaging(true)}
      >
        Manage lists
      </Button>
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${id}-${vm.tab}`}
        tabIndex={0}
      >
        {vm.items.length ? (
          <ul className={styles.list}>
            {vm.items.map((item) => (
              <TodoItem
                key={item.id}
                item={item}
                members={vm.members}
                lists={lists}
              />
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
          lists={lists}
          defaultListId={defaultList.id}
          defaultAssigneeId={vm.defaultAssigneeId}
          onAdd={vm.add}
          onAdded={() => setAdding(false)}
        />
      </Modal>
      <Modal
        open={managing}
        title="Manage to-do lists"
        onClose={() => setManaging(false)}
      >
        <TodoListManager />
      </Modal>
    </>
  );
}

export function Todos() {
  return (
    <PageCard className={styles.card} title="To-dos">
      <TodoBoundary fallback={<TodosFallback />} refreshEvery={pageRefreshMs}>
        <HouseholdResourceProvider resource={todoLists}>
          <HouseholdResourceLoadBoundary
            resource={todoLists}
            fallback={<TodosFallback />}
            failure="Unable to load to-do lists."
            notification={{
              key: "todo-lists-unavailable",
              message: "We couldn't load your to-do lists. Please try again.",
            }}
          >
            <TodoWorkspace />
          </HouseholdResourceLoadBoundary>
        </HouseholdResourceProvider>
      </TodoBoundary>
    </PageCard>
  );
}
