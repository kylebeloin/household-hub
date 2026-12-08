import {
  useCurrentHousehold,
  useResourceValue,
} from "../../contexts/household";
import { todos as todoResource } from "../../contexts/todo";
import type { IHouseholdMember, ITodoItem } from "../../models";

export interface IHouseholdTodo {
  item: ITodoItem;
  /** Who it is assigned to, or `null` when it is anyone's or a former member's. */
  assignee: IHouseholdMember | null;
}

/** Every open to-do in the household with who it is for; `personId` narrows them to that member's and unassigned ones. */
export function useHouseholdTodosViewModel(personId: string | null = null) {
  const household = useCurrentHousehold();
  const todos = useResourceValue(todoResource);
  return {
    items: todos
      .filter(
        (item) =>
          item.completedAt === null &&
          (!personId ||
            !item.assigneeUserId ||
            item.assigneeUserId === personId),
      )
      .map((item): IHouseholdTodo => ({
        item,
        assignee:
          household.members.find(
            (member) => member.id === item.assigneeUserId,
          ) ?? null,
      })),
  };
}
