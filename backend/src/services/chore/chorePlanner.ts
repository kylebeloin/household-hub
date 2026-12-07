import { RRule } from "rrule";
import {
  ChoreAssignment,
  ChoreSchedule,
  type IChoreDefinition,
} from "../../models/chore";
import type { IChorePlanner } from "../../repositories/chore";

// rrule has no zone support; dates are fed to it as UTC midnights and read back the same way.
const floating = (date: string) => new Date(`${date}T00:00:00Z`);
const dateOf = (value: Date) => value.toISOString().slice(0, 10);
const later = (a: string, b: string) => (a > b ? a : b);

/** The first date on the chore's rule after `from` (or on it, when `inclusive`). */
function ruleDate(
  chore: IChoreDefinition,
  from: string,
  inclusive: boolean,
): string | null {
  if (!chore.rrule) return null;
  const rule = new RRule({
    ...RRule.parseString(chore.rrule),
    dtstart: floating(chore.startsOn),
  });
  const next = rule.after(floating(from), inclusive);
  return next ? dateOf(next) : null;
}

function firstDue(chore: IChoreDefinition, today: string): string | null {
  const from = later(chore.startsOn, today);
  return chore.schedule === ChoreSchedule.Fixed
    ? ruleDate(chore, from, true)
    : from;
}

function firstAssignee(chore: IChoreDefinition): string | null {
  return chore.assignment === ChoreAssignment.Rotate
    ? (chore.rotationUserIds[0] ?? null)
    : chore.assigneeUserId;
}

/** The member after `current` in the rotation; the first when `current` has left it. */
function nextInRotation(
  chore: IChoreDefinition,
  current: string | null,
): string | null {
  const members = chore.rotationUserIds;
  const index = current === null ? -1 : members.indexOf(current);
  return members[(index + 1) % members.length] ?? null;
}

function sameSchedule(a: IChoreDefinition, b: IChoreDefinition): boolean {
  return (
    a.schedule === b.schedule &&
    a.rrule === b.rrule &&
    a.intervalDays === b.intervalDays &&
    a.startsOn === b.startsOn
  );
}

export const chorePlanner: IChorePlanner = {
  first(chore, today) {
    const dueDate = firstDue(chore, today);
    return dueDate ? { dueDate, assigneeUserId: firstAssignee(chore) } : null;
  },

  next(chore, previous, today) {
    let dueDate: string | null;
    switch (chore.schedule) {
      case ChoreSchedule.Once:
        return null;
      case ChoreSchedule.Fixed:
        // A late one does not leave a backlog: the next is the first rule date after today.
        dueDate = ruleDate(chore, later(previous.dueDate, today), false);
        break;
      case ChoreSchedule.AfterCompletion:
        dueDate = Temporal.PlainDate.from(today)
          .add({ days: chore.intervalDays ?? 1 })
          .toString();
        break;
    }
    if (!dueDate) return null;
    return {
      dueDate,
      assigneeUserId:
        chore.assignment === ChoreAssignment.Rotate
          ? nextInRotation(chore, previous.assigneeUserId)
          : chore.assigneeUserId,
    };
  },

  replan(before, after, open, today) {
    const keepDate = open !== null && sameSchedule(before, after);
    const dueDate = keepDate ? open.dueDate : firstDue(after, today);
    if (!dueDate || (open === null && sameSchedule(before, after))) {
      return null;
    }
    const current = open?.assigneeUserId ?? null;
    const assigneeUserId =
      after.assignment === ChoreAssignment.Fixed
        ? after.assigneeUserId
        : current !== null && after.rotationUserIds.includes(current)
          ? current
          : firstAssignee(after);
    return { dueDate, assigneeUserId };
  },
};
