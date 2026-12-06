import { createContext } from "react";
import type { TodoStore } from "./useTodoController";

export const TodoContext = createContext<TodoStore | null>(null);
