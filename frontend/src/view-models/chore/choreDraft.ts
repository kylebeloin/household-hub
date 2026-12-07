import {
  ChoreAssignment,
  ChoreSchedule,
  type IChore,
  type IChoreInput,
} from "../../models";
import { Temporal } from "../../utils/time";
import type { Result } from "../../utils/types";
import {
  buildRecurrence,
  emptyRecurrence,
  parseDate,
  recurrenceDraftOf,
  RepeatOption,
  weekdayOf,
  type IRecurrenceDraft,
  type WeekdayCode,
} from "../calendar";

/** The chore form's fields. Numbers stay strings while they are edited. */
export interface IChoreDraft extends IRecurrenceDraft {
  title: string;
  points: string;
  schedule: ChoreSchedule;
  intervalDays: string;
  startsOn: string;
  assignment: ChoreAssignment;
  assigneeUserId: string | null;
  /** In turn order. */
  rotationUserIds: string[];
}

const workWeek: WeekdayCode[] = ["MO", "TU", "WE", "TH", "FR"];

export function newChoreDraft(today: Temporal.PlainDate): IChoreDraft {
  return {
    ...emptyRecurrence(today),
    repeat: RepeatOption.Weekly,
    title: "",
    points: "0",
    schedule: ChoreSchedule.Fixed,
    intervalDays: "7",
    startsOn: today.toString(),
    assignment: ChoreAssignment.Fixed,
    assigneeUserId: null,
    rotationUserIds: [],
  };
}

export function choreDraftOf(chore: IChore, timeZone: string): IChoreDraft {
  const start = Temporal.PlainDate.from(chore.startsOn);
  return {
    ...recurrenceDraftOf(chore.rrule, start, true, timeZone),
    ...(chore.rrule ? {} : { repeat: RepeatOption.Weekly }),
    title: chore.title,
    points: String(chore.points),
    schedule: chore.schedule,
    intervalDays: String(chore.intervalDays ?? 7),
    startsOn: chore.startsOn,
    assignment: chore.assignment,
    assigneeUserId: chore.assigneeUserId,
    rotationUserIds: chore.rotationUserIds,
  };
}

/** A chore need not start on one of its days, so a weekly rule is built from the first chosen day on or after the start. */
function ruleStart(
  draft: IChoreDraft,
  start: Temporal.PlainDate,
): Temporal.PlainDate {
  const days =
    draft.repeat === RepeatOption.Weekdays
      ? workWeek
      : draft.repeat === RepeatOption.Weekly
        ? draft.weekdays
        : [];
  for (let offset = 0; days.length && offset < 7; offset++) {
    const day = start.add({ days: offset });
    if (days.includes(weekdayOf(day))) return day;
  }
  return start;
}

function wholeNumber(value: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const parsed = Number(value);
  return parsed >= min && parsed <= max ? parsed : null;
}

/** The API input for `draft`, or why it cannot be saved. */
export function choreInput(draft: IChoreDraft): Result<IChoreInput, string> {
  const title = draft.title.trim();
  if (!title) return [null, "Enter a name for the chore."];
  const points = wholeNumber(draft.points, 0, 1000);
  if (points === null)
    return [null, "Points must be a whole number up to 1000."];
  const start = parseDate(draft.startsOn);
  if (!start) return [null, "Choose a start date."];

  let rrule: string | null = null;
  let intervalDays: number | null = null;
  if (draft.schedule === ChoreSchedule.Fixed) {
    if (draft.repeat === RepeatOption.Weekly && !draft.weekdays.length)
      return [null, "Choose at least one day."];
    const [rule, error] = buildRecurrence(
      draft,
      ruleStart(draft, start),
      true,
      "UTC",
    );
    if (error) return [null, error];
    if (!rule) return [null, "Choose how often it repeats."];
    rrule = rule;
  } else if (draft.schedule === ChoreSchedule.AfterCompletion) {
    intervalDays = wholeNumber(draft.intervalDays, 1, 365);
    if (intervalDays === null)
      return [null, "Days between must be a whole number from 1 to 365."];
  }

  const rotate = draft.assignment === ChoreAssignment.Rotate;
  if (rotate && !draft.rotationUserIds.length)
    return [null, "Choose who takes turns."];
  return [
    {
      title,
      points,
      schedule: draft.schedule,
      rrule,
      intervalDays,
      startsOn: start.toString(),
      assignment: draft.assignment,
      assigneeUserId: rotate ? null : draft.assigneeUserId,
      rotationUserIds: rotate ? draft.rotationUserIds : [],
    },
    null,
  ];
}
