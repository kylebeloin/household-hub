import { useResourceValue } from "../../contexts/household";
import { todos as todoResource } from "../../contexts/todo";
import { useSignedInUser } from "../../contexts/user";

/** The signed-in user's open to-dos, for the home page summary. */
export function useMyTodosViewModel() {
  const user = useSignedInUser();
  const todos = useResourceValue(todoResource);
  return {
    items: todos.filter(
      (item) => item.completedAt === null && item.assigneeUserId === user.id,
    ),
  };
}
