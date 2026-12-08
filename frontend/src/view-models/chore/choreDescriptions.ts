import {
  ChoreAssignment,
  ChoreSchedule,
  type IChore,
  type IDueChore,
  type IHouseholdMember,
} from "../../models";
import { Temporal } from "../../utils/time";
import { describeRecurrence, formatShortDate } from "../calendar";

export interface IDueChoreRow {
  /** The occurrence id, which complete, skip and undo act on. */
  id: string;
  title: string;
  /** Who it is for; `null` for anyone. */
  assignee: IHouseholdMember | null;
  /** The assignee's name, or "Anyone". */
  assigneeName: string;
  /** "Due today" or "Overdue since …". */
  dueLabel: string;
  isOverdue: boolean;
  points: number;
}

type Names = Map<string, string>;

export const namesOf = (members: IHouseholdMember[]): Names =>
  new Map(members.map((member) => [member.id, member.displayName]));

const nameOf = (names: Names, userId: string | null) =>
  (userId && names.get(userId)) || "Anyone";

/** The member with `userId`, or `null` for nobody or a former member. */
export const memberOf = (
  members: IHouseholdMember[],
  userId: string | null,
): IHouseholdMember | null =>
  members.find((member) => member.id === userId) ?? null;

export function dueChoreRows(
  due: IDueChore[],
  members: IHouseholdMember[],
  today: Temporal.PlainDate,
): IDueChoreRow[] {
  const names = namesOf(members);
  return due.map((chore) => {
    const date = Temporal.PlainDate.from(chore.dueDate);
    const isOverdue = Temporal.PlainDate.compare(date, today) < 0;
    return {
      id: chore.id,
      title: chore.title,
      assignee: memberOf(members, chore.assigneeUserId),
      assigneeName: nameOf(names, chore.assigneeUserId),
      dueLabel: isOverdue
        ? `Overdue since ${formatShortDate(date)}`
        : "Due today",
      isOverdue,
      points: chore.points,
    };
  });
}

export function describeSchedule(chore: IChore): string {
  switch (chore.schedule) {
    case ChoreSchedule.Fixed:
      return chore.rrule ? describeRecurrence(chore.rrule) : "Repeats";
    case ChoreSchedule.AfterCompletion:
      return chore.intervalDays === 1
        ? "Every day after it's done"
        : `${chore.intervalDays} days after it's done`;
    case ChoreSchedule.Once:
      return `Once, on ${formatShortDate(Temporal.PlainDate.from(chore.startsOn))}`;
  }
}

export function describeAssignment(chore: IChore, names: Names): string {
  const next = chore.next
    ? `; next ${nameOf(names, chore.next.assigneeUserId)}`
    : "";
  return chore.assignment === ChoreAssignment.Rotate
    ? `Takes turns: ${chore.rotationUserIds.map((id) => nameOf(names, id)).join(", ")}${next}`
    : nameOf(names, chore.assigneeUserId);
}

/** When the open occurrence is due; who does it is shown beside it. */
export function describeNext(chore: IChore, today: Temporal.PlainDate): string {
  if (!chore.next) return "Finished";
  const date = Temporal.PlainDate.from(chore.next.dueDate);
  const days = today.until(date).days;
  const when =
    days < 0
      ? `overdue since ${formatShortDate(date)}`
      : days === 0
        ? "today"
        : days === 1
          ? "tomorrow"
          : formatShortDate(date);
  return `Next ${when}`;
}
