import { useTodos, useTodoStore } from "../../contexts/todo";
import { useSignedInUser } from "../../contexts/user";

/** The signed-in user's open to-dos, for the home page summary. */
export function useMyTodosViewModel() {
  const user = useSignedInUser();
  const todos = useTodos();
  const { isRefreshing, refresh } = useTodoStore();
  return {
    items: todos.filter(
      (item) => item.completedAt === null && item.assigneeUserId === user.id,
    ),
    isRefreshing,
    refresh,
  };
}
