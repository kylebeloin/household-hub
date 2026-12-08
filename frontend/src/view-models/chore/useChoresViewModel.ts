import { useChoreOverview, useChoreOverviewStore } from "../../contexts/chore";
import { useCurrentHousehold } from "../../contexts/household";
import {
  ChoreAssignment,
  type IChore,
  type IHouseholdMember,
} from "../../models";
import { StaleContextError } from "../../services/errors";
import { Temporal } from "../../utils/time";
import { parseDate, repeatLabel, RepeatOption } from "../calendar";
import { useSubmission } from "../useSubmission";
import {
  choreDraftOf,
  choreInput,
  newChoreDraft,
  type IChoreDraft,
} from "./choreDraft";
import {
  describeAssignment,
  describeNext,
  describeSchedule,
  dueChoreRows,
  memberOf,
  namesOf,
} from "./choreDescriptions";

const fixedRepeats = [
  RepeatOption.Daily,
  RepeatOption.Weekdays,
  RepeatOption.Weekly,
  RepeatOption.MonthlyByDate,
  RepeatOption.MonthlyByWeekday,
  RepeatOption.Yearly,
];

export interface IChoreRow {
  chore: IChore;
  schedule: string;
  /** Everyone who takes turns, in order; empty for one person or anyone. */
  turns: IHouseholdMember[];
  /** Whose turn is next, or the one person it is for; `null` for anyone. */
  assignee: IHouseholdMember | null;
  /** Who does it, in words, for assistive tech. */
  assignment: string;
  next: string;
}

/** The chores page: what is due now, every chore, and editing them. */
export function useChoresViewModel() {
  const { chores, due } = useChoreOverview();
  const store = useChoreOverviewStore();
  const household = useCurrentHousehold();
  const { isPending, submit, reset } = useSubmission<void>();
  const today = Temporal.Now.plainDateISO(household.timezone);
  const names = namesOf(household.members);
  const memberIn = (userId: string | null) =>
    memberOf(household.members, userId);

  return {
    due: dueChoreRows(due, household.members, today),
    chores: chores.map((chore): IChoreRow => ({
      chore,
      schedule: describeSchedule(chore),
      turns:
        chore.assignment === ChoreAssignment.Rotate
          ? chore.rotationUserIds
              .map(memberIn)
              .filter((member) => member !== null)
          : [],
      assignee: memberIn(chore.next?.assigneeUserId ?? chore.assigneeUserId),
      assignment: describeAssignment(chore, names),
      next: describeNext(chore, today),
    })),
    members: household.members,
    commands: store,
    disabled: isPending || store.isRefreshing,
    newDraft: () => newChoreDraft(today),
    draftOf: (chore: IChore) => choreDraftOf(chore, household.timezone),
    /** Repeat options phrased against the draft's start date. */
    repeatChoices: (draft: IChoreDraft) => {
      const start = parseDate(draft.startsOn) ?? today;
      const options =
        draft.repeat === RepeatOption.Custom
          ? [...fixedRepeats, RepeatOption.Custom]
          : fixedRepeats;
      return options.map((value) => ({
        value,
        label: repeatLabel(value, start),
      }));
    },
    /** For a `Form`: resolves to a validation message, or `null` once saved; throws on failure. */
    save: async (
      draft: IChoreDraft,
      choreId: string | null,
    ): Promise<string | null> => {
      const [input, invalid] = choreInput(draft);
      if (invalid !== null) return invalid;
      await (choreId ? store.update(choreId, input) : store.create(input));
      return null;
    },
    /** Resolves to an error message, or `null`. */
    archive: async (choreId: string): Promise<string | null> => {
      const result = await submit(() => store.archive(choreId));
      const error = result?.[1];
      if (!error) return null;
      if (error instanceof StaleContextError) {
        reset();
        return "Your household changed, so this chore was not removed.";
      }
      return "We couldn't remove this chore. Please try again.";
    },
  };
}
