import { dueChoresWithCompletions } from "../../contexts/chore";
import { useResourceStore, useResourceValue } from "../../contexts/household";
import { todos as todoResource } from "../../contexts/todo";
import { ChoreOccurrenceStatus } from "../../models";
import { useSignedInUser } from "../../contexts/user";
import type { ICheckItem } from "./ICheckItem";

/** My and unassigned chores and to-dos, with completed tasks kept at the bottom. */
export function useMyTasksViewModel() {
  const user = useSignedInUser();
  const choresDue = useResourceValue(dueChoresWithCompletions);
  const choreStore = useResourceStore(dueChoresWithCompletions);
  const todos = useResourceValue(todoResource);
  const todoStore = useResourceStore(todoResource);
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
    .map((item): ICheckItem => ({
      key: `todo-${item.id}`,
      title: item.title,
      isChecked: item.completedAt !== null,
      isRefreshing: todoStore.isRefreshing,
      check: () => todoStore.update(item.id, { completed: true }),
      uncheck: () => todoStore.update(item.id, { completed: false }),
    }));

  return {
    items: [...chores, ...todoItems].sort(
      (a, b) => Number(a.isChecked) - Number(b.isChecked),
    ),
  };
}
