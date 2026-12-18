import type { ITodoList, ITodoListInput } from "../../models";
import { TodoService } from "../../services/todo";
import { useHouseholdResource } from "../household";
import { useTodosStore } from "./useTodosStore";

export function useTodoListsController() {
  const { refresh: refreshItems } = useTodosStore();
  const { household, promise, refresh, isRefreshing, write } =
    useHouseholdResource("todo-lists", (current, signal) =>
      TodoService.listLists(current.id, signal),
    );
  return {
    promise,
    refresh,
    isRefreshing,
    create: (input: ITodoListInput, onCreated?: (list: ITodoList) => void) =>
      write(async () => {
        const list = await TodoService.createList(household.id, input);
        onCreated?.(list);
      }),
    rename: (id: string, input: ITodoListInput) =>
      write(() => TodoService.renameList(household.id, id, input)),
    remove: (id: string) =>
      write(
        () => TodoService.removeList(household.id, id),
        () => {
          refresh();
          refreshItems();
        },
      ),
  };
}

export type TodoListsStore = ReturnType<typeof useTodoListsController>;
