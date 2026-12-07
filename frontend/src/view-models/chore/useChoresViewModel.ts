import { useChoreOverview, useChoreOverviewStore } from "../../contexts/chore";
import { useCurrentHousehold } from "../../contexts/household";
import type { IChore } from "../../models";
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

  return {
    due: dueChoreRows(due, names, today),
    chores: chores.map((chore): IChoreRow => ({
      chore,
      schedule: describeSchedule(chore),
      assignment: describeAssignment(chore, names),
      next: describeNext(chore, names, today),
    })),
    members: household.members,
    commands: store,
    isRefreshing: store.isRefreshing,
    refresh: store.refresh,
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
