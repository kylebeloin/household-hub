import { startTransition, useRef, useState } from "react";
import { useHousehold, useHouseholdStore } from "../contexts/household";
import { useUser, useUserStore } from "../contexts/user";
import type { ITodoItem } from "../models";
import { StaleContextError } from "../services/errors";
import { TodoService } from "../services/todo";
import { useResource } from "../utils/resource";
import { tryCatch } from "../utils/tryCatch";

export type TodoTab = "mine" | "everyone";

export function useTodoViewModel() {
  const user = useUser();
  const household = useHousehold();
  const householdStore = useHouseholdStore();
  const userStore = useUserStore();
  if (!user || !household) throw new Error("No household is loaded");
  const householdId = household.id;
  const loaders = TodoService.loadersFor(user.id, householdId);
  const mine = useResource(loaders.listMine);
  const everyone = useResource(loaders.listAll);
  const mineDone = useResource(loaders.listMineDone);
  const everyoneDone = useResource(loaders.listAllDone);
  const [tab, setTab] = useState<TodoTab>("mine");
  const [status, setStatus] = useState<"open" | "done">("open");
  const [pending, setPending] = useState(false);
  const [changed, setChanged] = useState(false);
  const [message, setMessage] = useState("");
  const inFlight = useRef(false);
  const busy =
    pending ||
    changed ||
    mine.isRefreshing ||
    everyone.isRefreshing ||
    mineDone.isRefreshing ||
    everyoneDone.isRefreshing ||
    householdStore.isRefreshing ||
    userStore.isRefreshing;

  function refresh() {
    startTransition(() => {
      mine.refresh();
      everyone.refresh();
      mineDone.refresh();
      everyoneDone.refresh();
    });
  }

  function handleStale() {
    setChanged(true);
    mine.replace([]);
    everyone.replace([]);
    mineDone.replace([]);
    everyoneDone.replace([]);
    startTransition(() => {
      householdStore.refresh();
      userStore.refresh();
    });
    setMessage("Your household changed. Your changes were not saved.");
  }

  async function run(work: () => Promise<unknown>, success: string) {
    if (inFlight.current || busy)
      throw new Error("A to-do change is already pending");
    inFlight.current = true;
    setPending(true);
    setMessage("");
    const [, error] = await tryCatch(work);
    inFlight.current = false;
    setPending(false);
    if (error) {
      if (error instanceof StaleContextError) {
        handleStale();
      } else {
        setMessage("Unable to save your to-do change. Please try again.");
      }
      throw error;
    }
    setMessage(success);
    refresh();
  }

  return {
    user,
    household,
    tab,
    setTab,
    status,
    setStatus,
    busy,
    changed,
    message,
    promise:
      status === "done"
        ? tab === "mine"
          ? mineDone.promise
          : everyoneDone.promise
        : tab === "mine"
          ? mine.promise
          : everyone.promise,
    refresh,
    handleStale,
    add: (
      title: string,
      assigneeUserId: string | null = tab === "mine" ? user.id : null,
    ) =>
      run(
        () =>
          TodoService.create(householdId, {
            title: title.trim(),
            assigneeUserId,
          }),
        "To-do added.",
      ),
    toggle: (item: ITodoItem) =>
      run(
        () =>
          TodoService.update(householdId, item.id, {
            completed: item.completedAt === null,
          }),
        item.completedAt === null ? "To-do completed." : "To-do reopened.",
      ),
    assign: (item: ITodoItem, assigneeUserId: string | null) =>
      run(
        () => TodoService.update(householdId, item.id, { assigneeUserId }),
        "Assignee updated.",
      ),
    edit: (item: ITodoItem, title: string) =>
      run(
        () => TodoService.update(householdId, item.id, { title }),
        "To-do updated.",
      ),
    remove: (item: ITodoItem) =>
      run(() => TodoService.remove(householdId, item.id), "To-do deleted."),
  };
}

export type TodoViewModel = ReturnType<typeof useTodoViewModel>;

export function useMyTodosViewModel() {
  const user = useUser();
  const household = useHousehold();
  const householdStore = useHouseholdStore();
  const userStore = useUserStore();
  if (!user || !household) throw new Error("No household is loaded");
  const loaders = TodoService.loadersFor(user.id, household.id);
  const resource = useResource(loaders.listMine);
  return {
    household,
    ...resource,
    handleStale: () => {
      resource.replace([]);
      startTransition(() => {
        householdStore.refresh();
        userStore.refresh();
      });
    },
  };
}
