import type { ITodoList, ITodoListInput } from "../../models";
import { TodoService } from "../../services/todo";
import { defineHouseholdResource } from "../household";

export const todoLists = defineHouseholdResource({
  name: "todo-lists",
  load: (household, signal): Promise<ITodoList[]> =>
    TodoService.listLists(household.id, signal),
  commands: ({ household, write, refresh }) => ({
    create: (input: ITodoListInput, onCreated?: (list: ITodoList) => void) =>
      write(async () => {
        const list = await TodoService.createList(household.id, input);
        onCreated?.(list);
      }),
    rename: (id: string, input: ITodoListInput) =>
      write(() => TodoService.renameList(household.id, id, input)),
    remove: (id: string, refreshItems: () => void) =>
      write(
        () => TodoService.removeList(household.id, id),
        () => {
          refresh();
          refreshItems();
        },
      ),
  }),
});
