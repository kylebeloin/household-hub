import { dueChoresWithCompletions } from "../../contexts/chore";
import { useResourceStore, useResourceValue } from "../../contexts/household";
import { useTodos, useTodosStore } from "../../contexts/todo";
import { ChoreOccurrenceStatus } from "../../models";
import { useSignedInUser } from "../../contexts/user";
import { byDeadline } from "../todo/todoDeadline";
import { useTodoDeadlines } from "../todo/useTodoDeadlines";
import type { ICheckItem } from "./ICheckItem";

/** My and unassigned chores and to-dos, with completed tasks kept at the bottom. */
export function useMyTasksViewModel() {
  const user = useSignedInUser();
  const choresDue = useResourceValue(dueChoresWithCompletions);
  const choreStore = useResourceStore(dueChoresWithCompletions);
  const todos = useTodos();
  const todoStore = useTodosStore();
  const deadlines = useTodoDeadlines();
  const isMine = (assigneeUserId: string | null) =>
    assigneeUserId === null || assigneeUserId === user.id;

  const chores = choresDue
    .filter(
      (chore) =>
        chore.status !== ChoreOccurrenceStatus.Skipped &&
        isMine(chore.assigneeUserId),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map((chore): ICheckItem => {
      const isChecked = chore.status === ChoreOccurrenceStatus.Done;
      return {
        key: `chore-${chore.id}`,
        title: chore.title,
        isChecked,
        isRefreshing: choreStore.isRefreshing,
        check: () => choreStore.complete(chore.id),
        uncheck: () => choreStore.reopen(chore.id),
      };
    });

  const todoItems = todos
    .filter((item) => isMine(item.assigneeUserId))
    .sort(byDeadline)
    .map((item): ICheckItem => {
      const deadline = deadlines.describe(item);
      return {
        key: `todo-${item.id}`,
        title: item.title,
        isChecked: item.completedAt !== null,
        isRefreshing: todoStore.isRefreshing,
        metadata: deadline.label ?? undefined,
        isOverdue: deadline.isOverdue,
        check: () => todoStore.update(item.id, { completed: true }),
        uncheck: () => todoStore.update(item.id, { completed: false }),
      };
    });

  return {
    items: [...chores, ...todoItems].sort(
      (a, b) => Number(a.isChecked) - Number(b.isChecked),
    ),
  };
}
