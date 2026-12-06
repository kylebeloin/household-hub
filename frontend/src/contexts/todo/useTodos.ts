import { use } from "react";
import type { ITodoItem } from "../../models";
import { useTodoStore } from "./useTodoStore";

/** The household's open and recently completed to-dos. Suspends while they load, so call it under a boundary. */
export function useTodos(): ITodoItem[] {
  return use(useTodoStore().promise);
}
