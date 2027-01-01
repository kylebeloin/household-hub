import { useTodos } from "../../contexts/todo";
import { useSignedInUser } from "../../contexts/user";
import { deadlineDraft } from "./todoDeadline";
import { useTodoDeadlines } from "./useTodoDeadlines";

/** How many of the viewer's open to-dos are due on `date` (`YYYY-MM-DD`), in their zone. */
export function useTodosDueViewModel(date: string) {
  const user = useSignedInUser();
  const todos = useTodos();
  const { timeZone } = useTodoDeadlines();
  // The same to-dos the page this links to opens on.
  const count = todos.filter(
    (item) =>
      item.assigneeUserId === user.id &&
      item.completedAt === null &&
      deadlineDraft(item.dueAt, timeZone).date === date,
  ).length;

  return { count, noun: count === 1 ? "to-do" : "to-dos" };
}
