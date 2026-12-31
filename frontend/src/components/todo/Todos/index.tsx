import { useId, useState } from "react";
import {
  ResolveTodoLists,
  TodoListsProvider,
  useTodoListsStore,
  useTodosStore,
} from "../../../contexts/todo";
import { compactQuery, useMediaQuery } from "../../../utils/media";
import { pageRefreshMs, usePolling } from "../../../utils/resource";
import { TodoStatus, useTodoViewModel } from "../../../view-models/todo";
import { AddButton } from "../../actions/AddButton";
import { Button } from "../../actions/Button";
import { PageCard } from "../../content/PageCard";
import { ResourceBoundary } from "../../errors/ResourceBoundary";
import { TabPanel } from "../../navigation/Tabs";
import { Modal } from "../../overlays";
import { AddTodoForm } from "../AddTodoForm";
import { TodoBoundary } from "../TodoBoundary";
import { TodoItem } from "../TodoItem";
import { TodoListManager } from "../TodoListManager";
import { TodoTabs } from "../TodoTabs";
import { TodosFallback } from "./Fallback";
import styles from "./styles.module.css";

function TodoWorkspaceRefresh() {
  const todos = useTodosStore();
  const lists = useTodoListsStore();
  usePolling(() => {
    todos.refresh();
    lists.refresh();
  }, pageRefreshMs);
  return <TodoWorkspace />;
}

function TodoWorkspace() {
  const vm = useTodoViewModel();
  const id = useId();
  const panelId = `${id}-panel`;
  const compact = useMediaQuery(compactQuery);
  const [adding, setAdding] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [managing, setManaging] = useState(false);
  const activeFilterCount =
    Number(vm.status !== TodoStatus.Open) + Number(vm.listId !== "");

  return (
    <>
      <div className={styles.toolbar}>
        <TodoTabs
          idPrefix={id}
          panelId={panelId}
          value={vm.tab}
          onChange={vm.setTab}
        />
        {compact ? (
          <Button
            type="button"
            className={styles.filterButton}
            aria-label={`Filters${
              activeFilterCount > 0 ? `, ${activeFilterCount} active` : ""
            }`}
            aria-haspopup="dialog"
            aria-expanded={filtering}
            onClick={() => setFiltering(true)}
          >
            Filters
            {activeFilterCount > 0 && (
              <span aria-hidden="true"> ({activeFilterCount})</span>
            )}
          </Button>
        ) : (
          <>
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
            <select
              className={styles.select}
              aria-label="Filter by list"
              value={vm.listId}
              onChange={(event) => vm.setListId(event.target.value)}
            >
              <option value="">All lists</option>
              {vm.lists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.name}
                </option>
              ))}
            </select>
          </>
        )}
      </div>
      {!compact && (
        <Button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setManaging(true)}
        >
          Manage lists
        </Button>
      )}
      <TabPanel
        id={panelId}
        labelledBy={`${id}-${vm.tab}`}
        value={vm.tab}
        tabIndex={0}
      >
        {vm.groups.length ? (
          vm.groups.map((group) => (
            <section
              key={group.id}
              className={styles.group}
              aria-labelledby={`${id}-list-${group.id}`}
            >
              <h2 className={styles.groupHeading} id={`${id}-list-${group.id}`}>
                {group.name}
              </h2>
              <ul className={styles.list}>
                {group.items.map((item) => (
                  <TodoItem
                    key={item.id}
                    item={item}
                    members={vm.members}
                    lists={vm.lists}
                    timeZone={vm.timeZone}
                    deadline={vm.describeDeadline(item)}
                  />
                ))}
              </ul>
            </section>
          ))
        ) : (
          <p className={styles.empty}>{vm.emptyMessage}</p>
        )}
      </TabPanel>
      <AddButton label="Add a to-do" onClick={() => setAdding(true)} />
      <Modal open={adding} title="Add a to-do" onClose={() => setAdding(false)}>
        <AddTodoForm
          members={vm.members}
          lists={vm.lists}
          defaultListId={vm.defaultListId}
          defaultAssigneeId={vm.defaultAssigneeId}
          timeZone={vm.timeZone}
          onAdd={vm.add}
          onAdded={() => setAdding(false)}
        />
      </Modal>
      <Modal
        open={filtering}
        title="Filters"
        onClose={() => setFiltering(false)}
      >
        <div className={styles.filterSheet}>
          <label className={styles.filterField}>
            <span className={styles.filterLabel}>Status</span>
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
          </label>
          <div className={styles.filterField}>
            <div className={styles.filterFieldHeader}>
              <span className={styles.filterLabel}>List</span>
              <Button
                type="button"
                variant="plain"
                compact
                aria-haspopup="dialog"
                onClick={() => setManaging(true)}
              >
                Manage lists
              </Button>
            </div>
            <select
              className={styles.select}
              aria-label="Filter by list"
              value={vm.listId}
              onChange={(event) => vm.setListId(event.target.value)}
            >
              <option value="">All lists</option>
              {vm.lists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.name}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.filterActions}>
            <Button
              type="button"
              variant="plain"
              disabled={activeFilterCount === 0}
              onClick={() => {
                vm.setStatus(TodoStatus.Open);
                vm.setListId("");
              }}
            >
              Clear filters
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => setFiltering(false)}
            >
              Done
            </Button>
          </div>
        </div>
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

function TodoListsLoadBoundary() {
  const store = useTodoListsStore();
  return (
    <ResourceBoundary
      store={store}
      fallback={<TodosFallback />}
      failure="Unable to load to-do lists."
      notification={{
        key: "todo-lists-unavailable",
        message: "We couldn't load your to-do lists. Please try again.",
      }}
    >
      <ResolveTodoLists>
        <TodoWorkspaceRefresh />
      </ResolveTodoLists>
    </ResourceBoundary>
  );
}

export function Todos() {
  return (
    <PageCard className={styles.card} title="To-dos">
      <TodoBoundary fallback={<TodosFallback />}>
        <TodoListsProvider>
          <TodoListsLoadBoundary />
        </TodoListsProvider>
      </TodoBoundary>
    </PageCard>
  );
}
