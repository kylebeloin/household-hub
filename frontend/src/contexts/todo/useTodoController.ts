import type { ITodoInput, ITodoItem, ITodoUpdate } from "../../models";
import { TodoService } from "../../services/todo";
import { useHouseholdResource, type HouseholdLoader } from "../household";

const listTodos: HouseholdLoader<ITodoItem[]> = (household, signal) =>
  TodoService.list(household.id, signal);

/** Owns the household's to-do resource and the writes that change it. */
export function useTodoController() {
  const { household, write, promise, refresh, isRefreshing } =
    useHouseholdResource("todos", listTodos);
  const id = household.id;

  return {
    promise,
    refresh,
    isRefreshing,
    create: (input: ITodoInput) => write(() => TodoService.create(id, input)),
    update: (todoId: string, input: ITodoUpdate) =>
      write(() => TodoService.update(id, todoId, input)),
    remove: (todoId: string) => write(() => TodoService.remove(id, todoId)),
  };
}

export type TodoStore = ReturnType<typeof useTodoController>;
