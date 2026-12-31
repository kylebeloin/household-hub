import { dueChoresWithCompletions } from "../../contexts/chore";
import {
  useCurrentHousehold,
  useResourceStore,
  useResourceValue,
} from "../../contexts/household";
import { useTodos, useTodosStore } from "../../contexts/todo";
import { ChoreOccurrenceStatus } from "../../models";
import { Temporal } from "../../utils/time";
import { dueChoreRows } from "../chore/choreDescriptions";
import { byDeadline } from "../todo/todoDeadline";
import { useTodoDeadlines } from "../todo/useTodoDeadlines";
import type { ICheckItem } from "./ICheckItem";

/** Open tasks followed by completed tasks, with check and reopen commands. */
export function useKioskTasksViewModel(personId: string | null) {
  const household = useCurrentHousehold();
  const due = useResourceValue(dueChoresWithCompletions);
  const choreStore = useResourceStore(dueChoresWithCompletions);
  const todoItemsForHousehold = useTodos();
  const todoStore = useTodosStore();
  const deadlines = useTodoDeadlines();
  const isVisible = (assigneeUserId: string | null) =>
    !personId || !assigneeUserId || assigneeUserId === personId;
  const visibleChores = due.filter(
    (chore) =>
      chore.status !== ChoreOccurrenceStatus.Skipped &&
      isVisible(chore.assigneeUserId),
  );
  const completedIds = new Set(
    visibleChores
      .filter((chore) => chore.status === ChoreOccurrenceStatus.Done)
      .map((chore) => chore.id),
  );
  const rows = dueChoreRows(
    visibleChores,
    household.members,
    Temporal.Now.plainDateISO(household.timezone),
  ).sort((a, b) => Number(b.isOverdue) - Number(a.isOverdue));
  const choreItems = rows.map((chore): ICheckItem => {
    const isChecked = completedIds.has(chore.id);
    return {
      key: `chore-${chore.id}`,
      title: chore.title,
      isChecked,
      isRefreshing: choreStore.isRefreshing,
      metadata: [
        `${chore.points} pts`,
        ...(!isChecked && chore.isOverdue ? [chore.dueLabel] : []),
        chore.assigneeName,
      ].join(" · "),
      check: () => choreStore.complete(chore.id),
      uncheck: () => choreStore.reopen(chore.id),
    };
  });
  const visibleTodos = todoItemsForHousehold
    .filter((item) => isVisible(item.assigneeUserId))
    .sort(byDeadline)
    .map((item) => ({ item, deadline: deadlines.describe(item) }));
  const todoItems = visibleTodos.map(({ item, deadline }): ICheckItem => ({
    key: `todo-${item.id}`,
    title: item.title,
    isChecked: item.completedAt !== null,
    isRefreshing: todoStore.isRefreshing,
    metadata: [
      ...(item.completedAt === null && deadline.label ? [deadline.label] : []),
      household.members.find((member) => member.id === item.assigneeUserId)
        ?.displayName ?? "Anyone",
    ].join(" · "),
    isOverdue: deadline.isOverdue,
    check: () => todoStore.update(item.id, { completed: true }),
    uncheck: () => todoStore.update(item.id, { completed: false }),
  }));
  const items = [...choreItems, ...todoItems];

  return {
    items: items.sort((a, b) => Number(a.isChecked) - Number(b.isChecked)),
    openCount: items.filter((item) => !item.isChecked).length,
    overdueCount:
      rows.filter((chore) => chore.isOverdue && !completedIds.has(chore.id))
        .length +
      visibleTodos.filter(({ deadline }) => deadline.isOverdue).length,
  };
}
