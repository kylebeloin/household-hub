import { useEffect, useEffectEvent } from "react";
import type { ITodoInput, ITodoItem, ITodoUpdate } from "../../models";
import { StaleContextError } from "../../services/errors";
import type { IHouseholdData } from "../../services/household";
import { TodoService } from "../../services/todo";
import { useResource } from "../../utils/resource";
import { tryCatch } from "../../utils/tryCatch";
import { useHousehold, useHouseholdStore } from "../household";

type TodoLoader = (signal: AbortSignal) => Promise<ITodoItem[]>;

// `useResource` needs one stable loader per household; weak keys drop it when the household reloads.
const loaders = new WeakMap<IHouseholdData, TodoLoader>();

function loaderFor(household: IHouseholdData): TodoLoader {
  const existing = loaders.get(household);
  if (existing) return existing;
  const load: TodoLoader = (signal) => TodoService.list(household.id, signal);
  loaders.set(household, load);
  return load;
}

/** Owns the household's to-do resource and the writes that change it. */
export function useTodoController() {
  const household = useHousehold();
  if (!household) throw new Error("TodoProvider needs a loaded household");
  const { invalidate: invalidateHousehold } = useHouseholdStore();
  const { promise, refresh, isRefreshing } = useResource(loaderFor(household));

  const onLoadError = useEffectEvent((error: unknown) => {
    if (error instanceof StaleContextError) invalidateHousehold();
  });

  useEffect(() => {
    promise.catch((error: unknown) => onLoadError(error));
  }, [promise]);

  async function write(work: () => Promise<unknown>): Promise<void> {
    const [, error] = await tryCatch(work);
    if (error instanceof StaleContextError) invalidateHousehold();
    if (error) throw error;
    refresh();
  }

  return {
    promise,
    refresh,
    isRefreshing,
    create: (input: ITodoInput) =>
      write(() => TodoService.create(household.id, input)),
    update: (id: string, input: ITodoUpdate) =>
      write(() => TodoService.update(household.id, id, input)),
    remove: (id: string) => write(() => TodoService.remove(household.id, id)),
  };
}

export type TodoStore = ReturnType<typeof useTodoController>;
