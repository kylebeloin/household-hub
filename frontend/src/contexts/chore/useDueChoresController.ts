import type { IDueChore } from "../../models";
import { ChoreService } from "../../services/chore";
import { useHouseholdResource, type HouseholdLoader } from "../household";
import { occurrenceCommands } from "./occurrenceCommands";

const loadDue: HouseholdLoader<IDueChore[]> = (household, signal) =>
  ChoreService.due(household.id, signal);

/** Owns only what is due now, for displays such as the kiosk. */
export function useDueChoresController() {
  const { household, write, promise, refresh, isRefreshing } =
    useHouseholdResource("chores-due", loadDue);
  return {
    promise,
    refresh,
    isRefreshing,
    ...occurrenceCommands(household.id, write),
  };
}

export type DueChoresStore = ReturnType<typeof useDueChoresController>;
