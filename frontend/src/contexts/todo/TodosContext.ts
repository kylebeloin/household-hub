import { createContext } from "react";
import type { ITodoItem } from "../../models";
import type { IResolved } from "../../utils/resource";
import type { TodosStore } from "./useTodosController";

export const TodosStoreContext = createContext<TodosStore | null>(null);
export const TodosContext = createContext<IResolved<ITodoItem[]> | null>(null);
