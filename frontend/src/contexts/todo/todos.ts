import type { ITodoInput, ITodoItem, ITodoUpdate } from "../../models";
import { TodoService } from "../../services/todo";
import { defineHouseholdResource } from "../household";

/** The household's open and recently completed to-dos, and the writes that change them. */
export const todos = defineHouseholdResource({
  name: "todos",
  load: (household, signal): Promise<ITodoItem[]> =>
    TodoService.list(household.id, signal),
  commands: ({ household, write }) => ({
    create: (input: ITodoInput) =>
      write(() => TodoService.create(household.id, input)),
    update: (todoId: string, input: ITodoUpdate) =>
      write(() => TodoService.update(household.id, todoId, input)),
    remove: (todoId: string) =>
      write(() => TodoService.remove(household.id, todoId)),
  }),
});
