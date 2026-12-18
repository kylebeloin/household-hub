import { createContext } from "react";
import type { ITodoList } from "../../models";
import type { IResolved } from "../../utils/resource";
import type { TodoListsStore } from "./useTodoListsController";

export const TodoListsStoreContext = createContext<TodoListsStore | null>(null);
export const TodoListsContext = createContext<IResolved<ITodoList[]> | null>(
  null,
);
