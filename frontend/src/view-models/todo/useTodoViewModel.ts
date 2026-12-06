import { useState } from "react";
import { useHousehold } from "../../contexts/household";
import { useTodos, useTodoStore } from "../../contexts/todo";
import { useUser } from "../../contexts/user";
import type { ITodoInput } from "../../models";
import { TodoStatus } from "./TodoStatus";
import { TodoTab } from "./TodoTab";

/** Presentation state for the to-do page: which slice of the household's list is shown. */
export function useTodoViewModel() {
  const user = useUser();
  const household = useHousehold();
  const todos = useTodos();
  const store = useTodoStore();
  const [tab, setTab] = useState<TodoTab>(TodoTab.Mine);
  const [status, setStatus] = useState<TodoStatus>(TodoStatus.Open);
  if (!user || !household) throw new Error("No household is loaded");

  const showDone = status === TodoStatus.Done;
  const items = todos.filter(
    (item) =>
      (item.completedAt !== null) === showDone &&
      (tab === TodoTab.Everyone || item.assigneeUserId === user.id),
  );

  return {
    tab,
    setTab,
    status,
    setStatus,
    items,
    members: household.members,
    isRefreshing: store.isRefreshing,
    refresh: store.refresh,
    defaultAssigneeId: tab === TodoTab.Mine ? user.id : null,
    emptyMessage: showDone
      ? "Nothing completed in the last day."
      : tab === TodoTab.Mine
        ? "You have no open to-dos."
        : "Your household has no open to-dos.",
    add: (input: ITodoInput) => store.create(input),
  };
}
