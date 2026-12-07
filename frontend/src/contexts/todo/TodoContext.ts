import { createContext } from "react";
import type { ITodoItem } from "../../models";
import type { IResolved } from "../../utils/resource";
import type { TodoStore } from "./useTodoController";

export const TodoStoreContext = createContext<TodoStore | null>(null);

export const TodosContext = createContext<IResolved<ITodoItem[]> | null>(null);
