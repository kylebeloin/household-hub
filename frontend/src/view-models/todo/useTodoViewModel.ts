import { useState } from "react";
import { useCurrentHousehold } from "../../contexts/household";
import { useTodoLists, useTodos, useTodosStore } from "../../contexts/todo";
import { useSignedInUser } from "../../contexts/user";
import type { ITodoInput, ITodoItem } from "../../models";
import { TodoStatus } from "./TodoStatus";
import { TodoTab } from "./TodoTab";
import { byDeadline } from "./todoDeadline";
import { useTodoDeadlines } from "./useTodoDeadlines";

interface ITodoGroup {
  id: string;
  name: string;
  items: ITodoItem[];
}

/** Filters and groups the household's to-dos for the workspace. */
export function useTodoViewModel() {
  const user = useSignedInUser();
  const household = useCurrentHousehold();
  const todos = useTodos();
  const lists = useTodoLists();
  const store = useTodosStore();
  const deadlines = useTodoDeadlines();
  const [tab, setTab] = useState<TodoTab>(TodoTab.Mine);
  const [status, setStatus] = useState<TodoStatus>(TodoStatus.Open);
  const [listId, setListId] = useState("");

  const defaultList = lists.find((list) => list.isDefault);
  if (!defaultList) throw new Error("The household has no default to-do list");
  const selectedList = lists.find((list) => list.id === listId);
  const showDone = status === TodoStatus.Done;
  const groups = new Map<string, ITodoGroup>(
    lists.map(({ id, name }) => [id, { id, name, items: [] }]),
  );
  // Lists and items refresh independently; keep items visible between snapshots.
  const unavailable: ITodoGroup = {
    id: "",
    name: "List unavailable",
    items: [],
  };
  for (const item of [...todos].sort(byDeadline)) {
    if (
      (item.completedAt !== null) !== showDone ||
      (tab === TodoTab.Mine && item.assigneeUserId !== user.id) ||
      (selectedList && item.listId !== selectedList.id)
    ) {
      continue;
    }
    (groups.get(item.listId) ?? unavailable).items.push(item);
  }

  return {
    tab,
    setTab,
    status,
    setStatus,
    lists,
    listId: selectedList?.id ?? "",
    setListId,
    groups: [...groups.values(), unavailable].filter(
      (group) => group.items.length > 0,
    ),
    members: household.members,
    timeZone: deadlines.timeZone,
    describeDeadline: deadlines.describe,
    defaultListId: selectedList?.id ?? defaultList.id,
    defaultAssigneeId: tab === TodoTab.Mine ? user.id : null,
    emptyMessage: selectedList
      ? "No to-dos match your filters in this list."
      : showDone
        ? "Nothing completed in the last day."
        : tab === TodoTab.Mine
          ? "You have no open to-dos."
          : "Your household has no open to-dos.",
    add: (input: ITodoInput) => store.create(input),
  };
}
