import type { IDueChore } from "../../models";
import { ChoreService } from "../../services/chore";
import { defineHouseholdResource } from "../household";
import { occurrenceCommands } from "./occurrenceCommands";

/** Due chores and today's completions for checklists that keep completed tasks visible. */
export const dueChoresWithCompletions = defineHouseholdResource({
  name: "due-chores-with-completions",
  load: (household, signal): Promise<IDueChore[]> =>
    ChoreService.due(household.id, signal, true),
  commands: ({ household, write }) => occurrenceCommands(household.id, write),
});
