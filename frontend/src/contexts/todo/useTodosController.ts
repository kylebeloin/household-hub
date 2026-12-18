import type { ITodoInput, ITodoUpdate } from "../../models";
import { TodoService } from "../../services/todo";
import { useHouseholdResource } from "../household";

export function useTodosController() {
  const { household, promise, refresh, isRefreshing, write } =
    useHouseholdResource("todos", (current, signal) =>
      TodoService.list(current.id, signal),
    );
  return {
    promise,
    refresh,
    isRefreshing,
    create: (input: ITodoInput) =>
      write(() => TodoService.create(household.id, input)),
    update: (todoId: string, input: ITodoUpdate) =>
      write(() => TodoService.update(household.id, todoId, input)),
    remove: (todoId: string) =>
      write(() => TodoService.remove(household.id, todoId)),
  };
}

export type TodosStore = ReturnType<typeof useTodosController>;
