import { useDueChores, useDueChoresStore } from "../../contexts/chore";
import { useResourceStore, useResourceValue } from "../../contexts/household";
import { todos as todoResource } from "../../contexts/todo";
import { useSignedInUser } from "../../contexts/user";
import type { ICheckItem } from "./ICheckItem";

/** Chores due now, oldest first, then open to-dos; only the signed-in user's and anyone's. */
export function useMyTasksViewModel() {
  const user = useSignedInUser();
  const todos = useResourceValue(todoResource);
  const todoStore = useResourceStore(todoResource);
  const due = useDueChores();
  const choreStore = useDueChoresStore();
  const isMine = (assigneeUserId: string | null) =>
    assigneeUserId === null || assigneeUserId === user.id;

  const chores = due
    .filter((chore) => isMine(chore.assigneeUserId))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map((chore): ICheckItem => ({
      key: `chore-${chore.id}`,
      title: chore.title,
      check: () => choreStore.complete(chore.id),
      uncheck: () => choreStore.reopen(chore.id),
    }));

  const openTodos = todos
    .filter((item) => item.completedAt === null && isMine(item.assigneeUserId))
    .map((item): ICheckItem => ({
      key: `todo-${item.id}`,
      title: item.title,
      check: () => todoStore.update(item.id, { completed: true }),
      uncheck: () => todoStore.update(item.id, { completed: false }),
    }));

  return { items: [...chores, ...openTodos] };
}
