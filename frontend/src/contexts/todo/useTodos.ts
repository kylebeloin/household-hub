import type { ITodoItem } from "../../models";
import { useRequiredContext } from "../../utils/resource";
import { TodosContext } from "./TodoContext";

/** The household's open and recently completed to-dos. Use below `ResolveTodos`. */
export function useTodos(): ITodoItem[] {
  return useRequiredContext(TodosContext, "useTodos", "ResolveTodos").value;
}
