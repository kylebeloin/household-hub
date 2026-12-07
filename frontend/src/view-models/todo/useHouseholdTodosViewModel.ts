import { useCurrentHousehold } from "../../contexts/household";
import { useTodos } from "../../contexts/todo";

export interface IHouseholdTodo {
  id: string;
  title: string;
  /** Display name of who it is assigned to, or `null` when it is anyone's. */
  assignee: string | null;
}

/** Every open to-do in the household, with who it is assigned to. */
export function useHouseholdTodosViewModel() {
  const household = useCurrentHousehold();
  const todos = useTodos();
  const names = new Map(
    household.members.map((member) => [member.id, member.displayName]),
  );
  return {
    items: todos
      .filter((item) => item.completedAt === null)
      .map((item): IHouseholdTodo => ({
        id: item.id,
        title: item.title,
        assignee: item.assigneeUserId
          ? (names.get(item.assigneeUserId) ?? null)
          : null,
      })),
  };
}
