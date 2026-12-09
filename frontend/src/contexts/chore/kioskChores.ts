import type { IDueChore } from "../../models";
import { ChoreService } from "../../services/chore";
import { defineHouseholdResource } from "../household";
import { occurrenceCommands } from "./occurrenceCommands";

/** Due chores and today's completions for the kiosk checklist. */
export const kioskChores = defineHouseholdResource({
  name: "kiosk-chores",
  load: (household, signal): Promise<IDueChore[]> =>
    ChoreService.due(household.id, signal, true),
  commands: ({ household, write }) => occurrenceCommands(household.id, write),
});
