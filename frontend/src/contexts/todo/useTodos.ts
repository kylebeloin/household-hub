import { useRequiredContext } from "../../utils/resource";
import { TodosContext } from "./TodosContext";

export function useTodos() {
  return useRequiredContext(TodosContext, "useTodos", "ResolveTodos").value;
}
